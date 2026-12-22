
# unsent.

An anonymous message wall for notes, music, and words that are easier to leave here.

## What the site includes

- The public Freedom Wall accepts messages without requiring an account.
- The public Feed accepts trends with optional songs, username display, and text/music reply settings. Posts are public by default; account holders can choose an owner-only post.
- Public notes and trends support likes and replies. Trend replies can be limited to text, music, or both; song replies include a playable preview when the track provides one.
- Reply sections display without usernames to keep commenters anonymous.
- Account holders have a personal wall. Their share link opens that wall for both the owner and visitors.
- Messages sent through an account link appear on that account wall and its Read Messages page.
- Notes and trends can include an optional 30-second music preview. The preview loops while a post is open; the Spotify icon opens Spotify search for the track.
- The homepage shows up to three songs from the current wall's last seven days, with playable previews. Its top-three sign-off ranking counts all messages on that wall, whether it is the public Freedom Wall or an account inbox.
- Sign-off names are user-entered and do not verify a sender's identity.
- Open any note to read its full message and view its song details.

## Finding messages

The Browse search filters message text; it does not search for a recipient's name. To send a note to an account, use that account's share link. To read messages sent to an account, open its link or its Read Messages page.

## Privacy notes

Messages on account walls are visible to visitors with the account link, so they are not private inboxes. The wall does not display a sender account or email, but messages or sign-offs can identify the sender. There is currently no self-service message deletion. Avoid posting sensitive or identifying information.

Before publishing, copy [firestore.rules](./firestore.rules) into Firebase Console → Firestore Database → Rules and publish it. It preserves the current public message/inbox behavior, validates posts and replies, and restricts private trends to their owner; client-side filtering alone is not a privacy boundary.

## Homepage behavior

Visitors without a registered account see the public Freedom Wall at the plain homepage URL. A signed-in account holder opening that URL is redirected to their own account wall. The account's Freedom wall button opens the public wall.
