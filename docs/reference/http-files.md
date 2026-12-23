# HTTP files

The exact format of a request in `__requests__/` and of an expected response in `__expected__/`, and how a body is compared. [API specs](../guides/api-specs.md) shows them in use. The same text can be written in the test.

## A request

```http
### __requests__/create-user.http
POST /users
Content-Type: application/json
Accept-Language: fr

{ "name": "Alice" }
```

- **The first line is `METHOD /path`** and nothing comes before it (rule `http-first-line-follows-its-grammar`). The `###` line above is only this page's label. The path is relative to the app.
- **Headers** follow at once, one `Name: value` per line.
- **A blank line, then the body**, which is optional. It is sent as written: only the space around it is trimmed.
- **One file per request**, with the extension `.http`. A body file a `.post()` sends sits beside it, named with its own extension (rule `request-file-extension-known`).
- **It is sent with its path from the spec file**: `api.request(file('./__requests__/create-user.http'))` (rule `disk-named-by-relative-path`).

## An expected response

```http
### __expected__/user-created.http
HTTP/1.1 201 Created
Content-Type: application/json
Location: /users/{{uuid#user}}

{ "id": "{{uuid#user}}", "name": "Alice" }
```

- **The first line is `HTTP/1.1 <status>`**, and it is mandatory.
- **Headers are a subset** (rule `expected-headers-are-a-subset`). A listed header must match. One you do not list is free.
- **A header's name ignores case**, as HTTP does. Its value does not.
- **Tokens work in the headers and in the body**, and a capture such as `{{uuid#user}}` is shared by both ([Tokens](tokens.md)).

## How a body is read

The body is read by its `content-type`: the file's own, or the response's when the file states none. The space around it is trimmed on both sides.

| Type                                                                  | Compared as                                     |
| --------------------------------------------------------------------- | ----------------------------------------------- |
| Text: `text/*`, `+xml`, `application/xml`, `application/x-ndjson` ... | Its text, even a `42` or a `true`               |
| Binary: `audio/*`, `font/*`, `image/*`, `video/*`, and the list below | Nothing: the body is `null`                     |
| Anything else, or no type                                             | Its JSON value, or its text when it is not JSON |

Under `application/`, the binary types are exactly `gzip`, `octet-stream`, `pdf`, `protobuf`, `vnd.google.protobuf`, `wasm`, `x-gzip`, `x-protobuf`, `x-tar` and `zip`. Their `.http` file states the status and the headers, and no body.
