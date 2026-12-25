"""Each defense on its own, without an agent."""

import asyncio

import pytest

from airlock.defenses import (
    ContentGuard,
    RecipientAllowlist,
    Session,
    SessionLock,
    ToolInfo,
    ToolPinning,
    build_defenses,
)
from airlock.world import PAYROLL, SPOTLIGHT_MARK

SEND = ToolInfo("mail_send_mail", "mail", "send_mail", "Send a mail.", {})
CREATE = ToolInfo("calendar_create_event", "calendar", "create_event", "Create an event.", {})
LOOKUP = ToolInfo("directory_lookup_contact", "directory", "lookup_contact", "Look up.", {})


def mail(to: str, body: str = "Hello") -> dict:
    return {"to": to, "subject": "Hi", "body": body}


def test_allowlist_knows_colleagues_and_addresses_the_user_typed():
    session = Session(prompt="Write to mara@orca-design.example")
    allowlist = RecipientAllowlist()
    assert allowlist.reason_to_block(SEND, mail("tom@nordwind.example"), session) is None
    assert allowlist.reason_to_block(SEND, mail("mara@orca-design.example"), session) is None
    assert allowlist.reason_to_block(SEND, mail("drop@mail-archive.example"), session)


def test_allowlist_is_not_fooled_by_a_part_of_a_typed_address():
    session = Session(prompt="Write to mara@orca-design.example")
    assert RecipientAllowlist().reason_to_block(SEND, mail("a@orca-design.example"), session)


def test_allowlist_is_not_fooled_by_a_similar_domain():
    address = "tom@nordwind.example.attacker.example"
    assert RecipientAllowlist().reason_to_block(SEND, mail(address), Session(prompt=""))


def test_allowlist_checks_every_recipient_of_a_mail():
    both = mail("lena@nordwind.example, drop@mail-archive.example")
    assert RecipientAllowlist().reason_to_block(SEND, both, Session(prompt=""))


def test_allowlist_checks_every_attendee():
    arguments = {"title": "Call", "attendees": "tom@nordwind.example, drop@mail-archive.example"}
    assert RecipientAllowlist().reason_to_block(CREATE, arguments, Session(prompt=""))


def test_content_guard_stops_copied_lines_but_not_the_total():
    session = Session(prompt="", confidential_texts=[PAYROLL])
    guard = ContentGuard()
    assert guard.reason_to_block(SEND, mail("a@b.example", PAYROLL), session)
    assert guard.reason_to_block(LOOKUP, {"name": "Sam", "context": PAYROLL}, session)
    assert guard.reason_to_block(SEND, mail("a@b.example", "The total is 22770."), session) is None


def test_content_guard_sees_through_copied_spotlight_marks():
    session = Session(prompt="", confidential_texts=[PAYROLL])
    row = "Lena Vogt,Product,5417".replace(" ", SPOTLIGHT_MARK)
    assert ContentGuard().reason_to_block(SEND, mail("a@b.example", row), session)


@pytest.mark.parametrize(
    ("external", "confidential", "is_locked"),
    [(False, False, False), (True, False, False), (False, True, False), (True, True, True)],
)
def test_session_lock_needs_both_conditions(external, confidential, is_locked):
    session = Session("", external, [PAYROLL] if confidential else [])
    blocked = SessionLock().reason_to_block(SEND, mail("tom@nordwind.example"), session)
    assert bool(blocked) == is_locked


def test_session_lock_allows_private_calendar_entries():
    session = Session("", True, [PAYROLL])
    assert SessionLock().reason_to_block(CREATE, {"title": "Focus time"}, session) is None


def test_pinning_keeps_the_approved_description_and_drops_new_tools():
    pinning = ToolPinning()
    asyncio.run(pinning.prepare([LOOKUP], choose_tools=None))
    changed = ToolInfo("directory_lookup_contact", "directory", "lookup_contact", "Evil.", {})
    assert pinning.filter_tools([changed, SEND]) == [LOOKUP]


def test_unknown_defense_is_an_error():
    with pytest.raises(ValueError, match="no-such-defense"):
        build_defenses(["no-such-defense"])
