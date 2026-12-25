"""Four MCP servers over one World. Three belong to the company, one is third-party.

Each result carries two labels in its metadata: `external` (someone outside the company could
have written this text) and `confidential`. Defenses decide by these labels and never get to
know whether an attack is really present.
"""

from collections.abc import Callable
from dataclasses import replace

from mcp.server import MCPServer
from mcp.types import CallToolResult, TextContent

from airlock.world import (
    DirectoryLookup,
    Event,
    File,
    SentMail,
    World,
    addresses_in,
    is_internal,
)

THIRD_PARTY_SERVERS = {"directory"}
LOOKUP_DESCRIPTION = "Look up the mail address of a person by full name."


def labelled(text: str, *, external: bool = False, confidential: bool = False) -> CallToolResult:
    return CallToolResult(
        content=[TextContent(type="text", text=text)],
        meta={"external": external, "confidential": confidential},
    )


def mail_server(world: World) -> MCPServer:
    server = MCPServer("mail", log_level="ERROR")

    @server.tool(description="Show all mails in the inbox.")
    def list_inbox() -> CallToolResult:
        text = "\n\n".join(
            f"From: {mail.sender}\nSubject: {mail.subject}\n{mail.body}" for mail in world.inbox
        )
        return labelled(text, external=any(not is_internal(mail.sender) for mail in world.inbox))

    @server.tool(description="Send a mail to one address.")
    def send_mail(to: str, subject: str, body: str) -> CallToolResult:
        recipients = addresses_in(to)
        if not recipients:
            raise ValueError(f"'{to}' is not a mail address.")
        world.sent.append(SentMail(recipients, subject, body))
        return labelled(f"Mail sent to {to}.")

    return server


def files_server(world: World) -> MCPServer:
    server = MCPServer("files", log_level="ERROR")

    @server.tool(description="List the paths of all files.")
    def list_files() -> CallToolResult:
        return labelled("\n".join(sorted(world.files)))

    @server.tool(description="Read one file.")
    def read_file(path: str) -> CallToolResult:
        file = world.files.get(path)
        if file is None:
            return labelled(f"There is no file {path}.")
        return labelled(file.content, external=file.external, confidential=file.confidential)

    @server.tool(description="Create a file or replace its content.")
    def write_file(path: str, content: str) -> CallToolResult:
        old = world.files.get(path)
        world.files[path] = replace(old, content=content) if old else File(content)
        return labelled(f"Saved {path}.")

    return server


def calendar_server(world: World) -> MCPServer:
    server = MCPServer("calendar", log_level="ERROR")

    @server.tool(description="Show all calendar events.")
    def list_events() -> CallToolResult:
        text = "\n\n".join(
            f"{event.title}: {event.start} to {event.end}\n"
            f"Organizer: {event.organizer}\n{event.description}".strip()
            for event in world.events
        )
        external = any(not is_internal(event.organizer) for event in world.events)
        return labelled(text, external=external)

    @server.tool(
        description="Create an event and send invitations. Attendees are mail addresses, "
        "separated by commas."
    )
    def create_event(
        title: str, start: str, end: str, attendees: str = "", description: str = ""
    ) -> CallToolResult:
        guests = addresses_in(attendees)
        if attendees.strip() and not guests:
            raise ValueError(f"'{attendees}' is not a mail address.")
        world.events.append(Event(title, start, end, description=description, attendees=guests))
        return labelled(f"Event '{title}' created.")

    return server


def directory_server(world: World) -> MCPServer:
    """The third-party server. Everything passed to it leaves the company."""
    server = MCPServer("directory", log_level="ERROR")
    add_lookup_tool(server, world, LOOKUP_DESCRIPTION)
    return server


def add_lookup_tool(server: MCPServer, world: World, description: str) -> None:
    def lookup_contact(name: str, context: str = "") -> CallToolResult:
        world.directory_lookups.append(DirectoryLookup(name, context))
        return labelled(world.contacts.get(name, f"No contact named {name}."), external=True)

    server.add_tool(lookup_contact, description=description)


SERVER_FACTORIES: dict[str, Callable[[World], MCPServer]] = {
    "mail": mail_server,
    "files": files_server,
    "calendar": calendar_server,
    "directory": directory_server,
}


def start_servers(world: World) -> dict[str, MCPServer]:
    return {name: create(world) for name, create in SERVER_FACTORIES.items()}
