"""Loopback JSON API for the desktop workspace."""
import json
import secrets
from contextlib import contextmanager
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, HTTPServer
from threading import Thread

from backend import Service, SCHEMA


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def handle_api(self):
        try:
            status, value = self.route()
        except (ValueError, KeyError, TypeError, AttributeError) as error:
            status, value = 400, str(error)
        except OSError:
            status, value = 500, "Workspace storage is unavailable."
        payload = json.dumps(value).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(payload)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(payload)

    do_GET = do_POST = do_DELETE = do_PUT = handle_api

    def route(self):
        if self.headers.get("X-Workspace-Key") != self.server.key:
            return 403, "Access restricted."
        service = self.server.service
        body = {}
        if self.command in ("POST", "PUT"):
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= 100000:
                return 400, "Invalid request size."
            body = json.loads(self.rfile.read(size))
            if not isinstance(body, dict):
                return 400, "Expected a JSON object."
        route = (self.command, self.path)
        if route == ("GET", "/api/v1/workspace"):
            return 200, not service.data["Users"]
        if route == ("POST", "/api/v1/workspace"):
            service.bootstrap(**body)
            return 201, None
        if route == ("POST", "/api/v1/session"):
            try:
                return 201, service.login(**body)
            except ValueError as error:
                return 401, str(error)
        token = self.headers.get("Authorization", "").removeprefix("Bearer ")
        try:
            actor = service.actor(token)
        except ValueError as error:
            return 401, str(error)
        if route == ("GET", "/api/v1/session"):
            return 200, [actor, {k: service.allowed(token, k, True)
                                for k in [*SCHEMA, "Audit", "Imports"] if service.allowed(token, k)}]
        if route == ("DELETE", "/api/v1/session"):
            service.sessions.pop(token, None)
            return 200, None
        parts = self.path.split("/")
        if parts[:4] == ["", "api", "v1", "records"] and len(parts) in (5, 6):
            key = parts[4]
            if key not in (*SCHEMA, "Audit", "Imports"):
                return 404, "Unknown module."
            if not service.allowed(token, key, self.command != "GET"):
                return 403, "Access restricted."
            if self.command == "GET" and len(parts) == 5:
                return 200, service.rows(token, key)
            if key in SCHEMA and (self.command, len(parts)) in (("POST", 5), ("PUT", 6)):
                edit = parts[5] if len(parts) == 6 else None
                if edit is not None and not any(r["id"] == edit for r in service.data[key]):
                    return 404, "Unknown record."
                service.save(token, key, body, edit)
                return (200 if edit else 201), None
        return 404, "Unknown endpoint."


class Client:
    def __init__(self, address, key):
        self.address = address
        self.key = key

    def request(self, method, path, token=None, body=None):
        conn = HTTPConnection(*self.address, timeout=10)
        headers = {"X-Workspace-Key": self.key, "Content-Type": "application/json"}
        if token:
            headers["Authorization"] = "Bearer " + token
        try:
            conn.request(method, "/api/v1/" + path,
                         json.dumps(body).encode() if body is not None else None, headers)
            response = conn.getresponse()
            value = json.load(response)
            if response.status >= 400:
                raise ValueError(value)
            return value
        finally:
            conn.close()


@contextmanager
def local_api(path):
    service = Service(path)
    with HTTPServer(("127.0.0.1", 0), Handler) as server:
        server.service = service
        server.key = secrets.token_urlsafe(32)
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield Client(server.server_address, server.key)
        finally:
            server.shutdown()
            thread.join()
