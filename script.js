import {
  auth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signInAnonymously,
  signOut,
  onAuthStateChanged,
  db,
  collection,
  doc,
  addDoc,
  writeBatch,
  serverTimestamp,
  query,
  where,
  orderBy,
  onSnapshot
} from "./firebase.js?v=20261221-landing";
import { attachEngagement, createTrendCard } from './social.js?v=20261222-message-interactions';

const accountForm = document.getElementById('accountForm');
const accountDialog = document.getElementById('accountDialog');
const accountTrigger = document.getElementById('openAccount');
const messageDialog = document.getElementById('messageDialog');
const accountSubmit = document.getElementById('accountSubmit');
const accountMode = document.getElementById('accountMode');
const accountStatus = document.getElementById('accountStatus');
const accountSignedIn = document.getElementById('accountSignedIn');
const accountUserEmail = document.getElementById('accountUserEmail');
const accountPassword = document.getElementById('accountPassword');
const accountUsernameField = document.getElementById('accountUsernameField');
const accountUsernameInput = document.getElementById('accountUsername');
const accountProfileUsername = document.getElementById('accountProfileUsername');
const saveProfileUsernameButton = document.getElementById('saveProfileUsername');
const accountShareLink = document.getElementById('accountShareLink');
const copyAccountLinkButton = document.getElementById('copyAccountLink');
const homeEyebrow = document.getElementById('homeEyebrow');
const homeIntro = document.getElementById('homeIntro');
const homeFeatureGrid = document.getElementById('homeFeatureGrid');
const howItWorksSection = document.getElementById('howItWorksSection');
const browseLink = document.getElementById('browseLink');
const readMessagesLink = document.getElementById('readMessagesLink');
const wallNavigationLink = document.getElementById('wallNavigationLink');
const switchWallFeed = document.getElementById('switchWallFeed');
const wallModeSwitch = document.getElementById('wallModeSwitch');
const settingsMenu = document.getElementById('settingsMenu');
const yourPostsSection = document.getElementById('yourPostsSection');
const yourPostsList = document.getElementById('yourPostsList');
const yourPostsStatus = document.getElementById('yourPostsStatus');
const params = new URLSearchParams(window.location.search);
const profileUid = (params.get('u') || params.get('to') || '').trim();
const profileName = params.get('name')?.trim() || '';
const isProfileView = Boolean(profileUid);
const isLegacyRecipientLink = !params.get('u') && Boolean(params.get('to')?.trim());
const isFeedView = params.get('view') === 'feed';
let isCreatingAccount = true;

function updateHomepageIntro(username = '', isProfile = false) {
  const displayName = username.trim();
  homeEyebrow.textContent = displayName
    ? `${displayName}'s little space for unsent words`
    : 'A little space for unsent words';
  homeIntro.textContent = displayName
    ? `Leave ${displayName} a thought, a secret, or a message for everyone.`
    : isProfile
      ? 'Leave a thought, a secret, or a message for this account.'
      : 'Leave a thought, a secret, or a message for everyone. Read notes shared by the community.';
}

function getAccountPageUrl(uid, username = '') {
  const searchParams = new URLSearchParams({ u: uid });
  if (username.trim()) searchParams.set('name', username.trim());
  return `${window.location.origin}${window.location.pathname}?${searchParams.toString()}`;
}

accountTrigger.addEventListener('click', () => {
  settingsMenu.open = false;
  accountDialog.showModal();
});
document.getElementById('closeAccount').addEventListener('click', () => accountDialog.close());
accountDialog.addEventListener('click', event => {
  if (event.target === accountDialog) accountDialog.close();
});

accountMode.addEventListener('click', () => {
  isCreatingAccount = !isCreatingAccount;
  accountSubmit.textContent = isCreatingAccount ? 'Create account' : 'Log in';
  accountMode.textContent = isCreatingAccount
    ? 'Already have an account? Log in'
    : 'New here? Create an account';
  accountPassword.autocomplete = isCreatingAccount ? 'new-password' : 'current-password';
  accountUsernameField.hidden = !isCreatingAccount;
  accountUsernameInput.required = isCreatingAccount;
  accountStatus.textContent = '';
});

accountForm.addEventListener('submit', async event => {
  event.preventDefault();
  accountStatus.textContent = '';
  accountSubmit.disabled = true;

  const email = accountForm.elements.email.value.trim();
  const password = accountForm.elements.password.value;
  const username = accountUsernameInput.value.trim();
  if (isCreatingAccount && !username) {
    accountStatus.textContent = 'Choose a username for your account.';
    accountSubmit.disabled = false;
    return;
  }

  try {
    if (isCreatingAccount) {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName: username });
      accountProfileUsername.value = username;
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
  } catch (error) {
    const messages = {
      'auth/email-already-in-use': 'An account already uses this email. Try logging in.',
      'auth/invalid-credential': 'That email and password combination was not recognized.',
      'auth/invalid-email': 'Enter a valid email address.',
      'auth/operation-not-allowed': 'Email and password sign-in is not enabled for this Firebase project.',
      'auth/network-request-failed': 'Could not connect to Firebase. Check your internet connection and try again.',
      'auth/weak-password': 'Choose a password with at least 6 characters.'
    };
    accountStatus.textContent = messages[error.code] || 'We could not complete that request. Please try again.';
  } finally {
    accountSubmit.disabled = false;
  }
});

saveProfileUsernameButton.addEventListener('click', async () => {
  const user = auth.currentUser;
  const username = accountProfileUsername.value.trim();
  accountStatus.textContent = '';

  if (!user || user.isAnonymous) {
    accountStatus.textContent = 'Sign in to save a username.';
    return;
  }
  if (!username) {
    accountStatus.textContent = 'Choose a username for your account.';
    return;
  }

  saveProfileUsernameButton.disabled = true;
  try {
    await updateProfile(user, { displayName: username });
    accountShareLink.value = getAccountPageUrl(user.uid, username);
    if (!isProfileView) wallNavigationLink.href = getAccountPageUrl(user.uid, username);
    if (isProfileView && user.uid === profileUid) {
      updateHomepageIntro(username, true);
    }
    accountStatus.textContent = 'Your username has been saved.';
  } catch (error) {
    console.error('Unable to save the profile username:', error);
    accountStatus.textContent = 'Unable to save your username right now. Please try again.';
  } finally {
    saveProfileUsernameButton.disabled = false;
  }
});

document.getElementById('accountSignOut').addEventListener('click', async () => {
  accountStatus.textContent = '';
  try {
    await signOut(auth);
  } catch (error) {
    console.error('Unable to sign out:', error);
    accountStatus.textContent = 'Unable to sign out right now. Please try again.';
  }
});

copyAccountLinkButton.addEventListener('click', async () => {
  if (!accountShareLink.value) return;

  try {
    await navigator.clipboard.writeText(accountShareLink.value);
    accountStatus.textContent = 'Your account message link has been copied.';
  } catch (error) {
    console.error('Unable to copy the account link:', error);
    accountShareLink.focus();
    accountShareLink.select();
    accountStatus.textContent = 'Copy is unavailable here. Select and copy the link above.';
  }
});

/* =================================
   LIGHT AND DARK MODE
================================= */

const themeToggle = document.getElementById('themeToggle');

const savedTheme = localStorage.getItem('theme');

if (savedTheme !== 'light') {
  document.body.classList.add('dark');
  themeToggle.textContent = '☀ Theme';
} else {
  themeToggle.textContent = '☾ Theme';
}

themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');

  const isDark = document.body.classList.contains('dark');

  themeToggle.textContent = isDark ? '☀ Theme' : '☾ Theme';

  localStorage.setItem(
    'theme',
    isDark ? 'dark' : 'light'
  );
});


/* =================================
   SEARCH MESSAGES
================================= */

const searchInput = document.getElementById('search');
const notesContainer = document.getElementById('notes');
const wallStatus = document.getElementById('wallStatus');
const wallLabel = document.getElementById('wallLabel');
const wallTitle = document.getElementById('wallTitle');
const faqSection = document.getElementById('faqSection');
const weeklyHighlightsScope = document.getElementById('weeklyHighlightsScope');
const weeklyHighlightsDescription = document.getElementById('weeklyHighlightsDescription');
const weeklyHighlightsGrid = document.getElementById('weeklyHighlightsGrid');
const weeklySongCard = document.getElementById('weeklySongCard');
const weeklySongStatus = document.getElementById('weeklySongStatus');
const weeklySongList = document.getElementById('weeklySongList');
const weeklySongListHeading = document.getElementById('weeklySongListHeading');
const weeklySongEmptyState = document.getElementById('weeklySongEmptyState');
const weeklySongEmptyMessage = document.getElementById('weeklySongEmptyMessage');
const weeklySongPreviewStatus = document.getElementById('weeklySongPreviewStatus');
const weeklySenderCard = document.getElementById('weeklySenderCard');
const weeklySenderStatus = document.getElementById('weeklySenderStatus');
const weeklySenderList = document.getElementById('weeklySenderList');
const messageDestinationNotice = document.getElementById('messageDestinationNotice');
const messageDestinationLabel = document.getElementById('messageDestinationLabel');
const dialogTitle = document.getElementById('dialogTitle');
let unsubscribeFeed = null;
let unsubscribeOwnNotes = null;
let unsubscribeOwnTrends = null;
let feedGeneration = 0;
const weeklySongPreviewAudio = new Audio();
let activeWeeklyPreviewButton = null;

function formatMessageDate(value) {
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

function createNoteCard(
  messageText,
  songText = '',
  previewUrl = '',
  signoffText = '',
  createdAt = '',
  songTitle = '',
  songArtist = '',
  artworkUrl = '',
  trackUrl = '',
  postRef = null,
  postData = {}
) {
  const note = document.createElement('article');
  const content = document.createElement('div');
  const message = document.createElement('p');

  note.className = 'note';
  note.tabIndex = 0;
  note.setAttribute('role', 'button');
  note.setAttribute('aria-haspopup', 'dialog');
  note.dataset.previewUrl = previewUrl;
  note.dataset.songTitle = songTitle;
  note.dataset.songArtist = songArtist;
  note.dataset.artworkUrl = artworkUrl;
  note.dataset.trackUrl = trackUrl;
  message.className = 'message';
  message.textContent = messageText;
  content.append(message);
  note.append(content);

  if (songText) {
    const song = document.createElement('div');
    song.className = 'song';
    song.textContent = songText;
    note.append(song);
  }

  if (signoffText) {
    const signoff = document.createElement('div');
    signoff.className = 'sign-off';
    signoff.textContent = signoffText;
    note.append(signoff);
  }

  if (postData.personalPost) {
    const meta = document.createElement('div');
    meta.className = 'social-post-meta';
    meta.textContent = 'Your notes';
    note.append(meta);
  }

  const formattedDate = formatMessageDate(createdAt);
  if (formattedDate) {
    const timestamp = document.createElement('time');
    timestamp.className = 'note-time';
    timestamp.dateTime = createdAt?.toDate ? createdAt.toDate().toISOString() : new Date(createdAt).toISOString();
    timestamp.textContent = formattedDate;
    note.append(timestamp);
  }

  if (postRef) attachEngagement(note, postRef, postData);
  return note;
}

function createCarouselRow(rowNotes, direction) {
  const row = document.createElement('div');
  const track = document.createElement('div');
  const group = document.createElement('div');

  row.className = 'carousel-row';
  row.tabIndex = 0;
  row.setAttribute('aria-label', 'Freedom wall message row');
  row.dataset.direction = direction;
  track.className = 'carousel-track';
  group.className = 'carousel-group';

  rowNotes.forEach(note => {
    group.append(note);
  });

  track.append(group);
  row.append(track);
  notesContainer.append(row);

  requestAnimationFrame(() => updateCarouselAnimation(row));
}

function updateCarouselAnimation(row) {
  const track = row.querySelector('.carousel-track');
  if (!track) return;

  const distance = Math.max(0, track.scrollWidth - row.clientWidth);
  track.style.setProperty('--carousel-distance', `${distance}px`);
  track.style.setProperty('--carousel-duration', `${Math.max(18, distance / 24)}s`);
  track.classList.toggle('is-animated', distance > 12);
}

function renderNotes(messages) {
  notesContainer.replaceChildren();
  const notes = messages
    .filter(message => typeof message.message === 'string' && message.message.trim())
    .map(message => message.kind === 'trend'
      ? createTrendCard(message.id, message, message.visibility === 'private')
      : createNoteCard(
        message.message,
        message.song || '',
        message.previewUrl || '',
        message.signoff || '',
        message.createdAt,
        message.songTitle || '',
        message.songArtist || '',
        message.artworkUrl || '',
        message.trackUrl || '',
        message.ref || null,
        message
      ));

  const rowCount = Math.min(3, Math.ceil(notes.length / 4));
  const rowNotes = Array.from({ length: rowCount }, () => []);
  notes.forEach((note, index) => {
    rowNotes[index % rowCount].push(note);
  });

  rowNotes.forEach((row, index) => {
    createCarouselRow(row, index % 2 === 0 ? 'left-to-right' : 'right-to-left');
  });

  wallStatus.hidden = true;
  applyMessageSearch(searchInput.value);
}

function subscribeToFeed(targetQuery, errorMessage, kind = 'note') {
  if (unsubscribeFeed) unsubscribeFeed();
  unsubscribeFeed = null;
  const generation = ++feedGeneration;
  notesContainer.replaceChildren();
  searchInput.value = '';
  wallStatus.textContent = 'Loading messages...';
  wallStatus.hidden = false;
  prepareWeeklyActivity();

  unsubscribeFeed = onSnapshot(
    targetQuery,
    snapshot => {
      if (generation !== feedGeneration) return;
      const messages = snapshot.docs.map(document => ({
        ...document.data(),
        id: document.id,
        ref: document.ref,
        kind
      }));
      renderNotes(messages);
      renderWeeklyActivity(messages);
    },
    error => {
      if (generation !== feedGeneration) return;
      console.error(errorMessage, error);
      notesContainer.replaceChildren();
      wallStatus.textContent = errorMessage;
      wallStatus.hidden = false;
      weeklySongCard.hidden = true;
      weeklySongCard.classList.remove('is-empty');
      weeklyHighlightsGrid.classList.remove('has-empty-song');
      weeklySenderCard.hidden = true;
      weeklySongStatus.textContent = "This wall's weekly activity is unavailable right now.";
      weeklySongStatus.hidden = false;
      weeklySenderStatus.hidden = true;
    }
  );
}

function subscribeToWall() {
  subscribeToFeed(
    query(collection(db, 'messages'), orderBy('createdAt', 'desc')),
    'Unable to load the public wall. Please try again later.'
  );
}

function subscribeToInbox(uid) {
  subscribeToFeed(
    query(collection(db, 'users', uid, 'inbox'), orderBy('createdAt', 'desc')),
    'Unable to load your inbox. Please try again later.'
  );
}

function messageTime(value) {
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function subscribeToTrends() {
  subscribeToFeed(
    query(collection(db, 'trends'), where('visibility', '==', 'public')),
    'Unable to load the Feed. Please try again later.',
    'trend'
  );
}

function subscribeToOwnPosts(uid) {
  if (unsubscribeOwnNotes) unsubscribeOwnNotes();
  if (unsubscribeOwnTrends) unsubscribeOwnTrends();
  yourPostsSection.hidden = false;
  yourPostsStatus.textContent = 'Loading your posts...';
  yourPostsStatus.hidden = false;
  const postsById = new Map();
  let notesLoaded = false;
  let trendsLoaded = false;

  function renderOwnPosts() {
    if (!notesLoaded || !trendsLoaded) return;
    const posts = Array.from(postsById.values())
      .sort((first, second) => messageTime(second.createdAt) - messageTime(first.createdAt));
    yourPostsList.replaceChildren();
    posts.forEach(post => {
      if (post.kind === 'trend') {
        yourPostsList.append(createTrendCard(post.id, post, true));
      } else {
        yourPostsList.append(createNoteCard(
          post.message,
          post.song || '',
          post.previewUrl || '',
          post.signoff || '',
          post.createdAt,
          post.songTitle || '',
          post.songArtist || '',
          post.artworkUrl || '',
          post.trackUrl || '',
          post.ref,
          post
        ));
      }
    });
    yourPostsStatus.textContent = posts.length ? '' : 'No notes and trends available.';
    yourPostsStatus.hidden = Boolean(posts.length);
  }

  unsubscribeOwnNotes = onSnapshot(
    query(collection(db, 'messages'), where('authorUid', '==', uid)),
    snapshot => {
      notesLoaded = true;
      snapshot.docs.forEach(item => postsById.set(`note:${item.id}`, {
        ...item.data(), id: item.id, ref: item.ref, kind: 'note', personalPost: true
      }));
      renderOwnPosts();
    },
    error => {
      console.error('Unable to load your public notes:', error);
      yourPostsStatus.textContent = 'Your notes and trends could not be loaded. Check your connection or Firebase permissions.';
      yourPostsStatus.hidden = false;
    }
  );
  unsubscribeOwnTrends = onSnapshot(
    query(collection(db, 'trends'), where('authorUid', '==', uid)),
    snapshot => {
      trendsLoaded = true;
      snapshot.docs.forEach(item => {
        const trend = item.data();
        if (trend.showOnOwnWall === false) return;
        postsById.set(`trend:${item.id}`, {
          ...trend, id: item.id, ref: item.ref, kind: 'trend'
        });
      });
      renderOwnPosts();
    },
    error => {
      console.error('Unable to load your trends:', error);
      yourPostsStatus.textContent = 'Your notes and trends could not be loaded. Check your connection or Firebase permissions.';
      yourPostsStatus.hidden = false;
    }
  );
}

function stopWeeklySongPreview() {
  weeklySongPreviewAudio.pause();
  if (activeWeeklyPreviewButton) {
    setWeeklyPreviewButton(activeWeeklyPreviewButton, false);
    activeWeeklyPreviewButton = null;
  }
}

weeklySongPreviewAudio.addEventListener('ended', stopWeeklySongPreview);
weeklySongPreviewAudio.addEventListener('error', () => {
  if (!activeWeeklyPreviewButton) return;
  const songTitle = activeWeeklyPreviewButton.dataset.songTitle || 'the selected song';
  stopWeeklySongPreview();
  weeklySongPreviewStatus.textContent = `Unable to load the preview for "${songTitle}".`;
  weeklySongPreviewStatus.hidden = false;
  console.error(`Unable to load the preview for "${songTitle}".`);
});

function prepareWeeklyActivity() {
  stopWeeklySongPreview();
  weeklyHighlightsGrid.classList.remove('has-empty-song');
  weeklySongCard.hidden = true;
  weeklySongCard.classList.remove('is-empty');
  weeklySenderCard.hidden = true;
  weeklySongListHeading.hidden = false;
  weeklySongList.hidden = false;
  weeklySongEmptyState.hidden = true;
  weeklySongStatus.hidden = false;
  weeklySenderStatus.hidden = false;
  weeklySongStatus.textContent = "Loading this week's song activity...";
  weeklySenderStatus.textContent = "Loading sign-off activity...";
  weeklySongList.replaceChildren();
  weeklySenderList.replaceChildren();
  weeklySongPreviewStatus.hidden = true;
  weeklyHighlightsScope.textContent = isProfileView ? 'FROM THIS WALL' : 'FROM THE FREEDOM WALL';
  weeklyHighlightsDescription.textContent = isProfileView
    ? "Top songs are ranked from this week's messages; sign-offs are ranked across all messages on this account wall."
    : "Top songs are ranked from this week's public notes; sign-offs are ranked across the public Freedom Wall.";
}

function setWeeklyPreviewButton(button, isPlaying) {
  button.textContent = isPlaying ? 'Ⅱ' : '▶';
  button.setAttribute('aria-pressed', String(isPlaying));
  button.setAttribute(
    'aria-label',
    `${isPlaying ? 'Pause' : 'Play'} preview of ${button.dataset.songTitle}`
  );
}

function renderWeeklySongs(songs) {
  weeklySongList.replaceChildren();
  songs.forEach((song, index) => {
    const row = document.createElement('li');
    row.className = 'weekly-song-entry';
    if (index === 0) row.classList.add('is-featured');

    const rank = document.createElement('span');
    rank.className = 'weekly-song-number';
    rank.textContent = `#${index + 1}`;

    const artwork = document.createElement('div');
    artwork.className = 'weekly-song-artwork';
    if (song.artworkUrl100) {
      const image = document.createElement('img');
      image.src = song.artworkUrl100;
      image.alt = '';
      artwork.append(image);
    } else {
      artwork.textContent = '♫';
      artwork.setAttribute('aria-hidden', 'true');
    }

    const details = document.createElement('div');
    details.className = 'weekly-song-info';
    const title = document.createElement('h3');
    title.textContent = song.trackName;
    const artist = document.createElement('p');
    artist.textContent = song.artistName || 'Unknown artist';
    const count = document.createElement('p');
    count.className = 'weekly-song-count';
    count.textContent = isProfileView
      ? `${song.count} note${song.count === 1 ? '' : 's'} on this wall this week`
      : `${song.count} public note${song.count === 1 ? '' : 's'} this week`;
    details.append(title, artist, count);

    const controls = document.createElement('div');
    controls.className = 'weekly-song-controls';
    const previewButton = document.createElement('button');
    previewButton.className = 'weekly-song-preview';
    previewButton.type = 'button';
    previewButton.textContent = '▶';
    previewButton.dataset.songTitle = song.trackName;
    previewButton.disabled = !song.previewUrl;
    previewButton.setAttribute('aria-pressed', 'false');
    previewButton.setAttribute(
      'aria-label',
      song.previewUrl ? `Play preview of ${song.trackName}` : `No preview available for ${song.trackName}`
    );
    if (song.previewUrl) {
      previewButton.addEventListener('click', async () => {
        weeklySongPreviewStatus.hidden = true;
        if (activeWeeklyPreviewButton === previewButton) {
          stopWeeklySongPreview();
          return;
        }

        stopWeeklySongPreview();
        weeklySongPreviewAudio.src = song.previewUrl;
        weeklySongPreviewAudio.load();
        activeWeeklyPreviewButton = previewButton;
        setWeeklyPreviewButton(previewButton, true);
        try {
          await weeklySongPreviewAudio.play();
        } catch (error) {
          console.error(`Unable to play the preview for "${song.trackName}":`, error);
          stopWeeklySongPreview();
          weeklySongPreviewStatus.textContent = 'This song preview could not be played. Please try again later.';
          weeklySongPreviewStatus.hidden = false;
        }
      });
    }
    controls.append(previewButton);

    if (song.trackViewUrl) {
      const trackLink = document.createElement('a');
      const spotifyIcon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const spotifyPath = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      trackLink.className = 'spotify-link weekly-song-track-link';
      trackLink.href = `https://open.spotify.com/search/${encodeURIComponent(`${song.trackName} ${song.artistName}`.trim())}`;
      trackLink.target = '_blank';
      trackLink.rel = 'noopener noreferrer';
      trackLink.setAttribute('aria-label', `Search Spotify for ${song.trackName}`);
      spotifyIcon.setAttribute('viewBox', '0 0 24 24');
      spotifyIcon.setAttribute('aria-hidden', 'true');
      spotifyPath.setAttribute('d', 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.59 14.42a.75.75 0 0 1-1.03.25c-2.82-1.72-6.37-2.11-10.55-1.16a.75.75 0 1 1-.33-1.46c4.58-1.05 8.5-.59 11.66 1.34.35.21.46.67.25 1.03Zm1.47-3.27a.94.94 0 0 1-1.29.31c-3.23-1.99-8.16-2.56-11.98-1.4a.94.94 0 1 1-.55-1.8c4.37-1.32 9.8-.68 13.51 1.6.44.27.58.85.31 1.29Zm.13-3.4c-3.88-2.3-10.28-2.51-13.99-1.39a1.13 1.13 0 1 1-.66-2.16c4.26-1.29 11.34-1.04 15.82 1.61a1.13 1.13 0 0 1-1.17 1.94Z');
      spotifyIcon.append(spotifyPath);
      trackLink.append(spotifyIcon);
      controls.append(trackLink);
    }

    const useButton = document.createElement('button');
    useButton.className = 'primary';
    useButton.type = 'button';
    useButton.textContent = 'Use this song';
    useButton.addEventListener('click', () => {
      selectSongForMessage(song);
      messageDialog.showModal();
    });
    controls.append(useButton);
    row.append(rank, artwork, details, controls);
    weeklySongList.append(row);
  });
}

function renderWeeklySenders(senders) {
  weeklySenderList.replaceChildren();
  senders.forEach((sender, index) => {
    const row = document.createElement('li');
    row.className = 'weekly-sender-entry';

    const rank = document.createElement('span');
    rank.className = 'weekly-sender-rank';
    rank.textContent = `#${index + 1}`;

    const name = document.createElement('strong');
    name.className = 'weekly-sender-name';
    name.textContent = sender.name;

    const count = document.createElement('span');
    count.className = 'weekly-sender-count';
    count.textContent = isProfileView
      ? `${sender.count} message${sender.count === 1 ? '' : 's'} on this wall`
      : `${sender.count} public message${sender.count === 1 ? '' : 's'}`;

    row.append(rank, name, count);
    weeklySenderList.append(row);
  });
}

function renderWeeklyActivity(messages) {
  stopWeeklySongPreview();
  weeklySongPreviewStatus.hidden = true;
  const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const songs = new Map();
  const signoffs = new Map();

  messages.forEach(message => {
    const signoff = typeof message.signoff === 'string' ? message.signoff.trim() : '';
    if (signoff) {
      const signoffKey = signoff.toLocaleLowerCase();
      const sender = signoffs.get(signoffKey) || { name: signoff, count: 0 };
      sender.count += 1;
      signoffs.set(signoffKey, sender);
    }

    const createdAt = message.createdAt?.toDate
      ? message.createdAt.toDate()
      : new Date(message.createdAt);
    if (Number.isNaN(createdAt.getTime()) || createdAt.getTime() < weekAgo) return;

    const title = typeof message.songTitle === 'string' && message.songTitle.trim()
      ? message.songTitle.trim()
      : typeof message.song === 'string'
        ? message.song.trim()
        : '';
    if (!title) return;

    const artist = typeof message.songArtist === 'string' ? message.songArtist.trim() : '';
    const key = `${title.toLocaleLowerCase()}|${artist.toLocaleLowerCase()}`;
    const song = songs.get(key) || {
      trackName: title,
      artistName: artist,
      previewUrl: '',
      artworkUrl100: '',
      trackViewUrl: '',
      count: 0
    };
    song.count += 1;
    if (!song.previewUrl && typeof message.previewUrl === 'string') song.previewUrl = message.previewUrl;
    if (!song.artworkUrl100 && typeof message.artworkUrl === 'string') song.artworkUrl100 = message.artworkUrl;
    if (!song.trackViewUrl && typeof message.trackUrl === 'string') song.trackViewUrl = message.trackUrl;
    songs.set(key, song);
  });

  const topSongs = Array.from(songs.values())
    .sort((first, second) => second.count - first.count || first.trackName.localeCompare(second.trackName))
    .slice(0, 3);
  if (topSongs.length) {
    weeklyHighlightsGrid.classList.remove('has-empty-song');
    weeklySongCard.classList.remove('is-empty');
    weeklySongListHeading.hidden = false;
    weeklySongList.hidden = false;
    weeklySongEmptyState.hidden = true;
    renderWeeklySongs(topSongs);
    weeklySongCard.hidden = false;
    weeklySongStatus.hidden = true;
  } else {
    weeklyHighlightsGrid.classList.add('has-empty-song');
    weeklySongCard.classList.add('is-empty');
    weeklySongListHeading.hidden = true;
    weeklySongList.replaceChildren();
    weeklySongList.hidden = true;
    weeklySongEmptyMessage.textContent = isProfileView
      ? 'No songs have been added to messages on this wall in the last seven days.'
      : "No songs have been added to public notes in the last seven days.";
    weeklySongEmptyState.hidden = false;
    weeklySongCard.hidden = false;
    weeklySongStatus.hidden = true;
  }

  const topSenders = Array.from(signoffs.values())
    .sort((first, second) => second.count - first.count || first.name.localeCompare(second.name))
    .slice(0, 3);
  if (topSenders.length) {
    renderWeeklySenders(topSenders);
    weeklySenderCard.hidden = false;
    weeklySenderStatus.hidden = true;
  } else {
    weeklySenderCard.hidden = true;
    weeklySenderStatus.textContent = isProfileView
      ? 'No messages on this wall have a sign-off yet.'
      : 'No public messages have a sign-off yet.';
    weeklySenderStatus.hidden = false;
  }
}

onAuthStateChanged(auth, user => {
  const registeredUser = Boolean(user && !user.isAnonymous);
  accountForm.hidden = registeredUser;
  accountSignedIn.hidden = !registeredUser;
  const isOwnProfile = Boolean(registeredUser && isProfileView && user.uid === profileUid);
  const isPublicWallView = !isProfileView && params.get('wall') === 'public';

  if (registeredUser && !isProfileView && !isPublicWallView) {
    const accountUrl = getAccountPageUrl(user.uid, user.displayName || '');
    window.location.replace(window.location.hash === '#account' ? `${accountUrl}#account` : accountUrl);
    return;
  }

  faqSection.hidden = isProfileView;
  homeFeatureGrid.hidden = isOwnProfile;
  howItWorksSection.hidden = isOwnProfile;
  wallModeSwitch.hidden = isProfileView;
  yourPostsSection.hidden = !isOwnProfile;
  weeklyHighlightsGrid.closest('.weekly-song-section').hidden = isFeedView;
  const displayedProfileName = isOwnProfile ? user.displayName || profileName : profileName;
  wallNavigationLink.hidden = !registeredUser;
  wallNavigationLink.textContent = isOwnProfile ? 'Freedom wall' : 'My wall';
  wallNavigationLink.href = isOwnProfile
    ? 'index.html?wall=public'
    : registeredUser
      ? getAccountPageUrl(user.uid, user.displayName || '')
      : 'index.html';
  switchWallFeed.href = isFeedView
    ? 'index.html?wall=public'
    : 'index.html?wall=public&view=feed';
  switchWallFeed.textContent = isFeedView ? 'Wall' : 'Feed';
  accountUserEmail.textContent = user?.email || '';
  accountProfileUsername.value = user?.displayName || '';
  updateHomepageIntro(isProfileView ? displayedProfileName : '', isProfileView);
  accountTrigger.textContent = registeredUser ? 'My account' : 'Account';
  accountShareLink.value = registeredUser
    ? getAccountPageUrl(user.uid, user.displayName || '')
    : '';
  if (isFeedView && !isProfileView) {
    homeEyebrow.textContent = 'A LITTLE SPACE FOR EVERY TREND';
    homeIntro.textContent = 'Share a trend, add a song, and join the conversation.';
  }
  const browseParams = new URLSearchParams({ u: profileUid });
  if (profileName) browseParams.set('name', profileName);
  const messagesUrl = isProfileView ? `browse.html?${browseParams}` : 'browse.html';
  browseLink.href = messagesUrl;
  readMessagesLink.href = messagesUrl;
  if (user) accountStatus.textContent = '';

  if (isProfileView) {
    wallLabel.textContent = 'YOUR INBOX';
    wallTitle.textContent = 'Messages sent to you';
    subscribeToInbox(profileUid);
    if (isOwnProfile) {
      subscribeToOwnPosts(user.uid);
    } else {
      if (unsubscribeOwnNotes) unsubscribeOwnNotes();
      if (unsubscribeOwnTrends) unsubscribeOwnTrends();
    }
  } else {
    if (unsubscribeOwnNotes) unsubscribeOwnNotes();
    if (unsubscribeOwnTrends) unsubscribeOwnTrends();
    if (isFeedView) {
      wallLabel.textContent = 'COMMUNITY FEED';
      wallTitle.textContent = 'Trends from everyone';
      subscribeToTrends();
    } else {
      wallLabel.textContent = 'FREEDOM WALL';
      wallTitle.textContent = 'Notes from everyone';
      subscribeToWall();
    }
  }
});

function applyMessageSearch(queryText) {
  const searchTerm = queryText.toLowerCase().trim();
  notesContainer.querySelectorAll('.note').forEach(note => {
    note.style.display = note.textContent.toLowerCase().includes(searchTerm) ? '' : 'none';
  });
  notesContainer.querySelectorAll('.carousel-row').forEach(updateCarouselAnimation);
}

searchInput.addEventListener('input', (event) => {
  applyMessageSearch(event.target.value);
});

window.addEventListener('resize', () => {
  notesContainer.querySelectorAll('.carousel-row').forEach(updateCarouselAnimation);
});

const messageForm = document.getElementById('messageForm');
const messageStatus = document.getElementById('messageStatus');
const messageSubmitButton = messageForm.querySelector('.submit-message');
const songSearch = document.getElementById('songSearch');
const songResults = document.getElementById('songResults');
const selectedSong = document.getElementById('selectedSong');
const selectedSongPreview = document.getElementById('selectedSongPreview');
const selectedSongTitle = document.getElementById('selectedSongTitle');
const selectedSongArtist = document.getElementById('selectedSongArtist');
const selectedSongArtwork = document.getElementById('selectedSongArtwork');
const selectedSongLink = document.getElementById('selectedSongLink');
const selectedSongLabel = document.getElementById('selectedSongLabel');
const songPicker = document.getElementById('songPicker');
const clearSong = document.getElementById('clearSong');
const songLoopNote = document.getElementById('songLoopNote');
let songSearchTimeout;
let songSearchController;

function selectSongForMessage(track) {
  const trackName = track.trackName || '';
  const artistName = track.artistName || '';
  selectedSong.value = artistName ? `${trackName} - ${artistName}` : trackName;
  selectedSongPreview.value = track.previewUrl || '';
  selectedSongTitle.value = trackName;
  selectedSongArtist.value = artistName;
  selectedSongArtwork.value = track.artworkUrl100 || track.artworkUrl60 || '';
  selectedSongLink.value = `https://open.spotify.com/search/${encodeURIComponent(`${trackName} ${artistName}`.trim())}`;
  selectedSongLabel.textContent = selectedSong.value;
  clearSong.hidden = false;
  songLoopNote.hidden = !selectedSongPreview.value;
  songPicker.hidden = true;
  document.getElementById('openSongPicker').setAttribute('aria-expanded', 'false');
}

if (isProfileView) {
  messageDestinationLabel.textContent = 'A NOTE FOR THIS ACCOUNT';
  dialogTitle.textContent = 'Send a note to this account';
  messageDestinationNotice.textContent = 'This note will appear in the account inbox and in Read Messages for visitors.';
  messageDestinationNotice.hidden = false;
  messageSubmitButton.textContent = 'Send note to account';
}

document.querySelectorAll('a[href="#write"]').forEach(trigger => {
  trigger.addEventListener('click', event => {
    event.preventDefault();
    messageDialog.showModal();
  });
});

if (isLegacyRecipientLink || window.location.hash === '#write') {
  messageDialog.showModal();
}
if (window.location.hash === '#account') accountDialog.showModal();

document.getElementById('closeDialog').addEventListener('click', () => {
  messageDialog.close();
});

messageDialog.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    event.preventDefault();
    messageDialog.close();
  }
});

messageDialog.addEventListener('click', event => {
  if (event.target === messageDialog) {
    messageDialog.close();
  }
});

document.getElementById('openSongPicker').addEventListener('click', event => {
  const isExpanded = event.currentTarget.getAttribute('aria-expanded') === 'true';
  event.currentTarget.setAttribute('aria-expanded', String(!isExpanded));
  songPicker.hidden = isExpanded;

  if (!isExpanded) songSearch.focus();
});

songSearch.addEventListener('input', () => {
  window.clearTimeout(songSearchTimeout);
  if (songSearchController) songSearchController.abort();

  const query = songSearch.value.trim();
  if (query.length < 2) {
    songResults.textContent = query ? 'Type at least 2 characters to search.' : 'Search for a song or artist.';
    return;
  }

  songResults.textContent = 'Searching...';
  songSearchTimeout = window.setTimeout(async () => {
    songSearchController = new AbortController();

    try {
      const response = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=8`, {
        signal: songSearchController.signal
      });
      if (!response.ok) throw new Error('Song search unavailable');

      const data = await response.json();
      songResults.replaceChildren();

      if (!data.results.length) {
        songResults.textContent = 'No songs found. Try another search.';
        return;
      }

      data.results.forEach(track => {
        const result = document.createElement('button');
        const details = document.createElement('span');
        const title = document.createElement('strong');
        const artist = document.createElement('span');

        result.className = 'song-result';
        result.type = 'button';
        details.className = 'song-result-details';
        title.textContent = track.trackName;
        artist.textContent = track.artistName;
        details.append(title, artist);
        result.append(details);

        if (track.artworkUrl60) {
          const artwork = document.createElement('img');
          artwork.src = track.artworkUrl60;
          artwork.alt = '';
          artwork.width = 44;
          artwork.height = 44;
          result.prepend(artwork);
        }

        result.addEventListener('click', () => selectSongForMessage(track));

        songResults.append(result);
      });
    } catch (error) {
      if (error.name !== 'AbortError') {
        songResults.textContent = 'Song search is unavailable right now. Please try again.';
      }
    }
  }, 300);
});

clearSong.addEventListener('click', () => {
  selectedSong.value = '';
  selectedSongPreview.value = '';
  selectedSongTitle.value = '';
  selectedSongArtist.value = '';
  selectedSongArtwork.value = '';
  selectedSongLink.value = '';
  songLoopNote.hidden = true;
  selectedSongLabel.textContent = 'No song selected';
  clearSong.hidden = true;
});

messageForm.addEventListener('submit', async event => {
  event.preventDefault();
  messageStatus.textContent = '';

  const formData = new FormData(messageForm);
  const text = formData.get('message');
  const song = formData.get('song');
  const previewUrl = formData.get('previewUrl');
  const songTitle = formData.get('songTitle');
  const songArtist = formData.get('songArtist');
  const artworkUrl = formData.get('artworkUrl');
  const trackUrl = formData.get('trackUrl');
  const signoff = formData.get('signoff');

  const payload = {
    message: text.trim(),
    createdAt: serverTimestamp()
  };
  if (song) payload.song = song;
  if (trackUrl) payload.trackUrl = trackUrl;
  if (songTitle) payload.songTitle = songTitle;
  if (songArtist) payload.songArtist = songArtist;
  if (artworkUrl) payload.artworkUrl = artworkUrl;
  if (previewUrl) {
    payload.previewUrl = previewUrl;
  }
  if (signoff) payload.signoff = signoff;
  messageSubmitButton.disabled = true;
  try {
    if (!auth.currentUser) await signInAnonymously(auth);
    if (!profileUid && auth.currentUser) payload.authorUid = auth.currentUser.uid;
    const batch = writeBatch(db);
    if (profileUid) {
      batch.set(doc(collection(db, 'users', profileUid, 'inbox')), payload);
    } else {
      batch.set(doc(collection(db, 'messages')), payload);
    }
    await batch.commit();
  } catch (error) {
    console.error('Unable to save message to Firestore:', error);
    const messages = {
      'auth/operation-not-allowed': 'Guest posting is disabled in Firebase. Enable Anonymous sign-in in Firebase Authentication.',
      'auth/admin-restricted-operation': 'Guest posting is restricted. Check your Firebase Authentication settings.',
      'auth/network-request-failed': 'Could not connect to Firebase. Check your internet connection and try again.',
      'permission-denied': profileUid
        ? 'Firestore rules rejected this message. Allow signed-in visitors to write to the recipient inbox.'
        : 'Firestore rules rejected this post. Allow signed-in guest users to add public messages and account users to write to their inbox.',
      'unavailable': 'Firestore is temporarily unavailable. Please try again.'
    };
    messageStatus.textContent = messages[error.code]
      || `Your message could not be sent (${error.code || 'unknown error'}). Please try again.`;
    return;
  } finally {
    messageSubmitButton.disabled = false;
  }

  searchInput.value = '';

  messageForm.reset();
  selectedSongLabel.textContent = 'No song selected';
  songLoopNote.hidden = true;
  clearSong.hidden = true;
  songPicker.hidden = true;
  songSearch.value = '';
  songResults.textContent = 'Search for a song or artist.';
  document.getElementById('openSongPicker').setAttribute('aria-expanded', 'false');
  messageDialog.close();
  notesContainer.firstElementChild?.scrollIntoView({ behavior: 'smooth', block: 'center' });
});

const trendDialog = document.getElementById('trendDialog');
const trendForm = document.getElementById('trendForm');
const trendStatus = document.getElementById('trendStatus');
const trendSongSearch = document.getElementById('trendSongSearch');
const trendSongResults = document.getElementById('trendSongResults');
const trendSelectedSong = document.getElementById('trendSelectedSong');
const clearTrendSong = document.getElementById('clearTrendSong');
const trendVisibility = document.getElementById('trendVisibility');
const trendOwnWallField = document.getElementById('trendOwnWallField');
const trendShowOnOwnWall = document.getElementById('trendShowOnOwnWall');
let selectedTrendSong = null;
let trendSearchTimeout;
let trendSearchController;

function openTrendComposer() {
  trendStatus.textContent = '';
  const registeredUser = Boolean(auth.currentUser && !auth.currentUser.isAnonymous);
  const isPrivate = trendVisibility.value === 'private';
  trendOwnWallField.hidden = !registeredUser;
  trendShowOnOwnWall.disabled = isPrivate;
  if (!registeredUser) trendShowOnOwnWall.checked = false;
  if (isPrivate && registeredUser) trendShowOnOwnWall.checked = true;
  trendDialog.showModal();
}

document.getElementById('openTrendComposer').addEventListener('click', openTrendComposer);
document.getElementById('closeTrendDialog').addEventListener('click', () => trendDialog.close());
trendDialog.addEventListener('click', event => {
  if (event.target === trendDialog) trendDialog.close();
});

trendVisibility.addEventListener('change', () => {
  const isPrivate = trendVisibility.value === 'private';
  trendShowOnOwnWall.disabled = isPrivate;
  if (isPrivate && auth.currentUser && !auth.currentUser.isAnonymous) {
    trendShowOnOwnWall.checked = true;
  }
});

trendSongSearch.addEventListener('input', () => {
  window.clearTimeout(trendSearchTimeout);
  if (trendSearchController) trendSearchController.abort();
  const term = trendSongSearch.value.trim();
  if (term.length < 2) {
    trendSongResults.textContent = term ? 'Type at least 2 characters to search.' : 'Search for a song or artist.';
    return;
  }
  trendSongResults.textContent = 'Searching...';
  trendSearchTimeout = window.setTimeout(async () => {
    trendSearchController = new AbortController();
    try {
      const response = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=6`, {
        signal: trendSearchController.signal
      });
      if (!response.ok) throw new Error('Song search unavailable');
      const data = await response.json();
      trendSongResults.replaceChildren();
      if (!data.results.length) {
        trendSongResults.textContent = 'No songs found. Try another search.';
        return;
      }
      data.results.forEach(track => {
        const result = document.createElement('button');
        const details = document.createElement('span');
        const title = document.createElement('strong');
        const artist = document.createElement('span');
        result.className = 'song-result';
        result.type = 'button';
        details.className = 'song-result-details';
        title.textContent = track.trackName;
        artist.textContent = track.artistName;
        details.append(title, artist);
        result.append(details);
        result.addEventListener('click', () => {
          selectedTrendSong = track;
          trendSelectedSong.textContent = `${track.trackName} - ${track.artistName}`;
          clearTrendSong.hidden = false;
          trendSongResults.replaceChildren();
        });
        trendSongResults.append(result);
      });
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('Unable to search for trend songs:', error);
        trendSongResults.textContent = 'Song search is unavailable right now. Please try again.';
      }
    }
  }, 300);
});

clearTrendSong.addEventListener('click', () => {
  selectedTrendSong = null;
  trendSelectedSong.textContent = 'No song selected';
  clearTrendSong.hidden = true;
});

trendForm.addEventListener('submit', async event => {
  event.preventDefault();
  trendStatus.textContent = '';
  const user = auth.currentUser;
  const visibility = document.getElementById('trendVisibility').value;
  if (visibility === 'private' && (!user || user.isAnonymous)) {
    trendStatus.textContent = 'Sign in to create a private trend. Public trends do not require an account.';
    return;
  }
  const submitButton = document.getElementById('submitTrend');
  submitButton.disabled = true;
  try {
    if (!auth.currentUser) await signInAnonymously(auth);
    const author = auth.currentUser;
    const showUsername = document.getElementById('trendShowUsername').checked;
    const trend = {
      message: document.getElementById('trendText').value.trim(),
      authorUid: author.uid,
      showUsername,
      authorName: showUsername ? author.displayName || 'Anonymous' : '',
      visibility,
      showOnOwnWall: Boolean(!author.isAnonymous && (visibility === 'private' || trendShowOnOwnWall.checked)),
      allowTextComments: document.getElementById('trendTextComments').checked,
      allowMusicComments: document.getElementById('trendMusicComments').checked,
      createdAt: serverTimestamp()
    };
    if (selectedTrendSong) {
      trend.songTitle = selectedTrendSong.trackName || '';
      trend.songArtist = selectedTrendSong.artistName || '';
      trend.artworkUrl = selectedTrendSong.artworkUrl100 || selectedTrendSong.artworkUrl60 || '';
      trend.previewUrl = selectedTrendSong.previewUrl || '';
      trend.trackUrl = `https://open.spotify.com/search/${encodeURIComponent(`${trend.songTitle} ${trend.songArtist}`.trim())}`;
    }
    await addDoc(collection(db, 'trends'), trend);
    trendForm.reset();
    selectedTrendSong = null;
    trendSelectedSong.textContent = 'No song selected';
    clearTrendSong.hidden = true;
    trendSongSearch.value = '';
    trendSongResults.textContent = 'Search for a song or artist.';
    trendDialog.close();
  } catch (error) {
    console.error('Unable to publish trend:', error);
    trendStatus.textContent = `Your trend could not be published (${error.code || 'unknown error'}). Please try again.`;
  } finally {
    submitButton.disabled = false;
  }
});

if (window.location.hash === '#trend') openTrendComposer();
