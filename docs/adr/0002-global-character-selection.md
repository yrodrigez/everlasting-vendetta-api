# One character selection across devices and Discord

The web previously trusted a cached client snapshot while Discord read `ev_member.is_selected`, so the same user could have two different active characters. PostgreSQL now owns the selection and serializes changes per user; a stale browser or Redis entry cannot restore a previous choice. The extra database read lets us verify ownership and use the registered realm without guessing when a profile is incomplete.

## Consequences

- A role update belongs to a character and cannot switch the user's selection.
- Losing the selected character requires a new explicit choice, even if only one other character remains.
- A reservation prepared for one character must not silently transfer to a different character on the same realm.
