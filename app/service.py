"""The one WSGI entry of the library service: /api/account/* is the visitor accounts' saved data (account_api), /api/study/* is the interview
questions and /api/environment/* the addresses of the environment page's services (study_api and environment_api, both read from files
of the image, for a signed-in visitor only), everything else is the books library (books_api). One process, one bucket key, one
Deployment (see the books-api component of the GitOps repository)."""

from . import account_api, books_api, environment_api, study_api


def app(environ, start_response):
    path = environ.get("PATH_INFO") or ""
    if path.startswith("/api/account/"):
        return account_api.app(environ, start_response)
    if path == "/api/study" or path.startswith("/api/study/"):
        return study_api.app(environ, start_response)
    if path == "/api/environment" or path.startswith("/api/environment/"):
        return environment_api.app(environ, start_response)
    return books_api.app(environ, start_response)
