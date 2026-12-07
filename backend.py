"""Local application service. Each command commits all related changes together."""
import copy
import hashlib
import hmac
import json
import os
import secrets
from datetime import date, datetime, timedelta
from decimal import Decimal, InvalidOperation
from pathlib import Path
from uuid import uuid4

ROLES = ('Administrator','Director','Finance Manager','Inventory Manager','Project Coordinator','Volunteer')
SCHEMA = {
 'Projects': {'Name':'text','Coordinator':'text','Budget':'money','Status':['Active','Planned','Completed'],'Objective':'optional'},
 'Donors': {'Name':'text','Category':['Individual','Corporate','Institutional','Foundation','Trust','Other'],'Contact':'optional','Communication':['Email','Phone','No contact'],'Recurring':['No','Yes'],'Status':['Active','Inactive']},
 'Inventory': {'Name':'text','Category':['Groceries','Educational materials','Clothing','Medical supplies','Furniture','Electronics','General supplies'],'Unit':'text','Minimum':'number','Location':'text','Expiry':'optional date'},
 'Beneficiaries': {'Name':'text','Project':'@Projects','Enrolled':'date','Status':['Active','Completed'],'Assistance':'optional'},
 'Donations': {'Donor':'@Donors','Type':['Monetary','In-kind'],'Date':'date','Project':'@Projects','Amount':'conditional','Item':'?Inventory','Quantity':'conditional','Method':['Bank transfer','UPI','Cash','Cheque','Other'],'Reference':'optional'},
 'Finance': {'Type':['Income','Expense','Transfer'],'Account':['Bank','Cash'],'Category':'text','Amount':'positive money','Date':'date','Project':'?Projects','Reference':'optional'},
 'Movements': {'Item':'@Inventory','Type':['Receipt','Return','Issue','Adjustment in','Adjustment out'],'Quantity':'positive','Date':'date','Reason':'text'},
 'Distribution': {'Project':'@Projects','Beneficiary':'?Beneficiaries','Item':'@Inventory','Quantity':'positive','Date':'date','Location':'text'},
 'Users': {'Name':'text','Role':list(ROLES),'Password':'password','Status':['Active','Inactive']},
}
READ = {'Director':set(SCHEMA)-{'Users','Beneficiaries','Distribution'},'Finance Manager':{'Projects','Donors','Donations','Finance'},'Inventory Manager':{'Projects','Inventory','Movements','Distribution'},'Project Coordinator':{'Projects'},'Volunteer':set()}
WRITE = {'Finance Manager':{'Donors','Donations','Finance'},'Inventory Manager':{'Inventory','Movements','Distribution'},'Project Coordinator':{'Projects'}}
def ident():
    return uuid4().hex[:12]
def password(value,salt):
    return hashlib.pbkdf2_hmac('sha256',value.encode(),bytes.fromhex(salt),180000).hex()
def numeric(v,positive=False,money=False):
    try:
        n=Decimal(str(v))
        if not n.is_finite() or n<0 or (positive and not n) or n>Decimal('999999999999') or n.as_tuple().exponent < (-2 if money else -3): raise ValueError()
        return format(n,'f')
    except (ValueError,InvalidOperation): raise ValueError('Enter a valid '+('positive ' if positive else 'non-negative ')+'number with the supported precision.')
class Service:
    def __init__(self,path):
        self.path=Path(path)
        self.sessions={}
        if self.path.exists(): self.data=json.loads(self.path.read_text(encoding='utf8'))
        else: self.data={k:[] for k in [*SCHEMA,'Audit','Imports']}
    def commit(self,d):
        self.path.parent.mkdir(parents=True,exist_ok=True)
        tmp=self.path.with_suffix('.tmp')
        tmp.write_text(json.dumps(d,ensure_ascii=False),encoding='utf8')
        os.replace(tmp,self.path)
        self.data=d
    def bootstrap(self,name,pw,sample):
        if self.data['Users']: raise ValueError('Workspace already exists.')
        d=copy.deepcopy(self.data)
        self.apply(d,'Users',dict(Name=name,Password=pw,Role='Administrator',Status='Active'),name)
        if sample:
            today=date.today().isoformat()
            p=self.apply(d,'Projects',dict(Name='Community nutrition',Coordinator=name,Budget='120000',Status='Active',Objective='Support food access'),name)
            donor=self.apply(d,'Donors',dict(Name='Sample Foundation',Category='Foundation',Communication='Email',Recurring='Yes',Status='Active'),name)
            item=self.apply(d,'Inventory',dict(Name='Rice',Category='Groceries',Unit='kg',Minimum='25',Location='Main store'),name)
            self.apply(d,'Movements',dict(Item=item,Type='Receipt',Quantity='80',Date=today,Reason='Sample opening stock'),name)
            self.apply(d,'Donations',dict(Donor=donor,Type='Monetary',Date=today,Project=p,Amount='45000',Method='Bank transfer'),name)
        self.commit(d)
    def login(self,name,pw):
        for u in self.data['Users']:
            if u['Name'].casefold()==name.strip().casefold() and u['Status']=='Active' and hmac.compare_digest(password(pw,u['salt']),u['hash']):
                token=secrets.token_urlsafe(32)
                self.sessions[token]=(u['id'],datetime.now()+timedelta(hours=8))
                return token
        raise ValueError('Check your username and password.')
    def actor(self,t):
        uid,expiry=self.sessions.get(t,(None,datetime.min))
        for u in self.data['Users']:
            if u['id']==uid and expiry>datetime.now() and u['Status']=='Active': return {'id':uid,'Name':u['Name'],'Role':u['Role']}
        raise ValueError('Please sign in again.')
    def allowed(self,t,k,write=False):
        r=self.actor(t)['Role']
        return r=='Administrator' or k in (WRITE if write else READ).get(r,set())
    def rows(self,t,k):
        if not self.allowed(t,k): raise ValueError('Access restricted.')
        return [{a:b for a,b in r.items() if a not in ('salt','hash')} for r in self.data[k]]
    def audit(self,d,actor,action):
        d['Audit'].insert(0,dict(id=ident(),Time=datetime.now().isoformat(timespec='seconds'),Staff=actor,Action=action))
    def apply(self,d,k,values,actor,edit=None):
        r={'id':edit or ident()}
        for key,kind in SCHEMA[k].items():
            v=str(values.get(key,'') or '').strip()
            if isinstance(kind,list):
                if v not in kind: raise ValueError(f'Choose a valid {key}.')
            elif kind.startswith(('@','?')):
                if not (not v and kind[0]=='?') and not any(x['id']==v for x in d[kind[1:]]): raise ValueError(f'Choose a valid {key}.')
            elif kind in ('positive','positive money','money','number'): v=numeric(v,'positive' in kind,'money' in kind)
            elif kind=='date' or (kind=='optional date' and v): v=date.fromisoformat(v).isoformat()
            elif kind=='password':
                if not v and edit: continue
                if len(v)<10: raise ValueError('Use a password of at least 10 characters.')
                r['salt']=secrets.token_hex(16)
                r['hash']=password(v,r['salt'])
                continue
            elif kind=='text' and not v: raise ValueError(f'{key} is required.')
            if len(v)>1000: raise ValueError(f'{key} is too long.')
            r[key]=v
        if 'Name' in r and any(x['Name'].casefold()==r['Name'].casefold() and x['id']!=edit for x in d[k]): raise ValueError('This name is already in use.')
        if edit:
            if k not in ('Projects','Inventory','Beneficiaries','Donors','Users'): raise ValueError('Posted records are locked.')
            old=next(x for x in d[k] if x['id']==edit)
            old.update(r)
            if not any(u['Role']=='Administrator' and u['Status']=='Active' for u in d['Users']): raise ValueError('An active administrator is required.')
        else:
            r['Staff']=actor
            if k=='Inventory': r['Available']='0'
            if k=='Donations':
                if r['Type']=='Monetary':
                    r['Amount']=numeric(r['Amount'],True,True)
                    r.update(Item='',Quantity='')
                    self.apply(d,'Finance',dict(Type='Income',Account='Cash' if r['Method']=='Cash' else 'Bank',Category='Donation',Amount=r['Amount'],Date=r['Date'],Project=r['Project'],Reference=r['id']),actor)
                else:
                    r['Amount']=''
                    r['Quantity']=numeric(r['Quantity'],True)
                    self.apply(d,'Movements',dict(Item=r['Item'],Type='Receipt',Quantity=r['Quantity'],Date=r['Date'],Reason=r['id']),actor)
            if k=='Distribution':
                if r['Beneficiary'] and not any(x['id']==r['Beneficiary'] and x['Project']==r['Project'] for x in d['Beneficiaries']): raise ValueError('Beneficiary belongs to another project.')
                self.apply(d,'Movements',dict(Item=r['Item'],Type='Issue',Quantity=r['Quantity'],Date=r['Date'],Reason=r['id']),actor)
            if k=='Movements':
                item=next(x for x in d['Inventory'] if x['id']==r['Item'])
                stock=Decimal(item['Available'])+Decimal(r['Quantity'])*(-1 if r['Type'] in ('Issue','Adjustment out') else 1)
                if stock<0: raise ValueError('Insufficient stock for this operation.')
                item['Available']=str(stock)
            d[k].insert(0,r)
        self.audit(d,actor,('Updated ' if edit else 'Created ')+k+' / '+r['id'])
        return r['id']
    def save(self,t,k,v,edit=None):
        if not self.allowed(t,k,True): raise ValueError('Access restricted.')
        d=copy.deepcopy(self.data)
        self.apply(d,k,v,self.actor(t)['Name'],edit)
        self.commit(d)
    def import_rows(self,t,k,rows,filename,confirm=False):
        if not self.allowed(t,'Imports') or k not in ('Donors','Projects','Inventory','Beneficiaries','Donations','Finance','Movements','Distribution'): raise ValueError('Access restricted.')
        digest=hashlib.sha256(json.dumps([k,rows],sort_keys=True,default=str).encode()).hexdigest()
        if any(x['Digest']==digest for x in self.data['Imports']): raise ValueError('This batch has already been imported.')
        d=copy.deepcopy(self.data)
        errors=[]
        for n,row in enumerate(rows,2):
            try: self.apply(d,k,row,self.actor(t)['Name'])
            except (ValueError,KeyError) as e: errors.append(f'Row {n}: {e}')
        if errors: raise ValueError('\n'.join(errors))
        if not rows: raise ValueError('Workbook is empty.')
        if confirm:
            d['Imports'].insert(0,dict(id=ident(),File=filename,Module=k,Rows=len(rows),Digest=digest))
            self.audit(d,self.actor(t)['Name'],'Imported '+filename)
            self.commit(d)
