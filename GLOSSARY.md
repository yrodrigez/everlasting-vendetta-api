# Everlasting Vendetta API

Backend for the Everlasting Vendetta guild: characters, members, gear score and raids across the WoW Classic realms the guild plays on.

## Language

**Realm**:
Game server a character lives on, identified by its slug (`living-flame`, `spineshatter`, `forever`). A character only exists within one **Realm**.
_Avoid_: server, namespace

**Forever**:
Game version whose characters are identified by **Character Slug** alone, with no realm in Blizzard's URL. Blizzard has no realm for it; to the API it is one **Realm**, slug `forever`, because names are unique across all of it.

**Character Name**:
Name that identifies a character within its **Realm**, as shown in game. On **Forever** it is always the full `Name Surname`; the first name alone identifies no character.
_Avoid_: bare "name" on Forever, first name, surname as identity

**Character Slug**:
URL form of a **Character Name**, following the same convention as a **Realm** slug: lowercase, spaces replaced by hyphens (`Rime Fang` → `rime-fang`).
_Avoid_: using the slug as the stored or displayed name

**Member**:
Character registered with the guild, identified by the character id Blizzard assigns.
_Avoid_: character (when meaning the stored record), player

**Guild Member**:
User with at least one **Member** in the Everlasting Vendetta guild on any allowed **Realm**, **Forever** included.

**Selected Character**:
The single **Member** a user has most recently confirmed across all devices and **Realms**. A user can have no **Selected Character**, including after unlinking that **Member**.

**Selected Role**:
The user's last valid choice of combat role or combination of roles for a particular **Member**. Each **Member** retains its own choice regardless of which one is the **Selected Character**.
_Avoid_: guildie
