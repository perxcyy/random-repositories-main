import { db, collection, query, where, orderBy, onSnapshot } from './firebase.js?v=20261221-landing';
import { attachEngagement, createTrendCard } from './social.js?v=20261222-message-interactions';

const browseThemeToggle = document.getElementById('themeToggle');
const browseSearch = document.getElementById('browseSearch');
const allMessages = document.getElementById('allMessages');
const browseLabel = document.getElementById('browseLabel');
const browseTitle = document.getElementById('browseTitle');
const browseDescription = document.getElementById('browseDescription');
const browseWriteLink = document.getElementById('browseWriteLink');
const browseWallFeedLink = document.getElementById('browseWallFeedLink');
const browseWallModeSwitch = document.getElementById('browseWallModeSwitch');
const browseStatus = document.getElementById('browseStatus');
const params = new URLSearchParams(window.location.search);
const profileUid = (params.get('u') || params.get('to') || '').trim();
const profileName = params.get('name')?.trim() || '';
const isFeedView = params.get('view') === 'feed';
const isInboxView = Boolean(profileUid) && !isFeedView;

browseWallModeSwitch.hidden = isInboxView;
browseWallFeedLink.hidden = isInboxView;
browseWallFeedLink.href = isFeedView
  ? 'browse.html'
  : isInboxView
    ? 'browse.html'
    : 'browse.html?view=feed';
browseWallFeedLink.textContent = isFeedView || isInboxView ? 'Wall' : 'Feed';

if (isFeedView) {
  browseLabel.textContent = 'COMMUNITY FEED';
  browseTitle.textContent = 'Trends from everyone';
  browseDescription.textContent = 'Join the conversation and share a song.';
  browseWriteLink.href = 'index.html?wall=public&view=feed#trend';
} else if (profileUid) {
  browseLabel.textContent = 'ACCOUNT MESSAGES';
  browseTitle.textContent = profileName ? `Messages for ${profileName}` : 'Messages for this account';
  browseDescription.textContent = "All messages shown on this account's homepage wall.";
  const profileParams = new URLSearchParams({ u: profileUid });
  if (profileName) profileParams.set('name', profileName);
  browseWriteLink.href = `index.html?${profileParams}#write`;
}

if (localStorage.getItem('theme') !== 'light') {
  document.body.classList.add('dark');
  browseThemeToggle.textContent = '☀ Theme';
} else {
  browseThemeToggle.textContent = '☾ Theme';
}

browseThemeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  browseThemeToggle.textContent = isDark ? '☀ Theme' : '☾ Theme';
  localStorage.setItem('theme', isDark ? 'dark' : 'light');
});

function formatMessageDate(value) {
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

function messageTime(value) {
  const date = value?.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? 0 : date.getTime();
}

function renderMessages(messages) {
  allMessages.replaceChildren();
  const entries = messages
    .filter(entry => typeof entry.message === 'string' && entry.message.trim())
    .sort((first, second) => messageTime(second.createdAt) - messageTime(first.createdAt));

  entries.forEach(entry => {
    if (entry.kind === 'trend') {
      allMessages.append(createTrendCard(entry.id, entry, false, { showCounts: true }));
      return;
    }
    const note = document.createElement('article');
    const content = document.createElement('div');
    const message = document.createElement('p');

    note.className = 'note';
    note.tabIndex = 0;
    note.setAttribute('role', 'button');
    note.setAttribute('aria-haspopup', 'dialog');
    note.dataset.previewUrl = typeof entry.previewUrl === 'string' ? entry.previewUrl : '';
    note.dataset.songTitle = typeof entry.songTitle === 'string' ? entry.songTitle : '';
    note.dataset.songArtist = typeof entry.songArtist === 'string' ? entry.songArtist : '';
    note.dataset.artworkUrl = typeof entry.artworkUrl === 'string' ? entry.artworkUrl : '';
    note.dataset.trackUrl = typeof entry.trackUrl === 'string' ? entry.trackUrl : '';
    note.classList.add('has-engagement');
    message.className = 'message';
    message.textContent = entry.message;
    content.append(message);
    note.append(content);

    if (typeof entry.song === 'string' && entry.song.trim()) {
      const song = document.createElement('div');
      song.className = 'song';
      song.textContent = entry.song;
      note.append(song);
    }

    if (typeof entry.signoff === 'string' && entry.signoff.trim()) {
      const signoff = document.createElement('div');
      signoff.className = 'sign-off';
      signoff.textContent = entry.signoff;
      note.append(signoff);
    }

    const timestampValue = entry.createdAt?.toDate ? entry.createdAt.toDate().toISOString() : '';
    const formattedDate = formatMessageDate(entry.createdAt);
    if (formattedDate) {
      const timestamp = document.createElement('time');
      timestamp.className = 'note-time';
      timestamp.dateTime = timestampValue;
      timestamp.textContent = formattedDate;
      note.append(timestamp);
    }

    attachEngagement(note, entry.ref, entry, { showCounts: true });
    allMessages.append(note);
  });

  applyBrowseSearch(browseSearch.value);
  browseStatus.hidden = true;
}

function getMessagesQuery() {
  if (isFeedView) return query(collection(db, 'trends'), where('visibility', '==', 'public'));
  if (profileUid) return query(collection(db, 'users', profileUid, 'inbox'), orderBy('createdAt', 'desc'));
  return query(collection(db, 'messages'), orderBy('createdAt', 'desc'));
}

if (profileUid && !isFeedView) {
  const paramsForWall = new URLSearchParams({ u: profileUid });
  if (profileName) paramsForWall.set('name', profileName);
  browseWriteLink.href = `index.html?${paramsForWall}#write`;
}

onSnapshot(
  getMessagesQuery(),
  snapshot => {
    const messages = snapshot.docs.map(docSnap => ({
      ...docSnap.data(),
      id: docSnap.id,
      ref: docSnap.ref,
      kind: isFeedView ? 'trend' : 'note'
    }));
    renderMessages(messages);
  },
  error => {
    console.error('Unable to load community posts from Firestore:', error);
    browseStatus.textContent = isFeedView
      ? 'Unable to load the Feed. Please try again later.'
      : profileUid
        ? "Unable to load this account's messages. Please try again later."
        : 'Unable to load public messages. Please try again later.';
    browseStatus.hidden = false;
  }
);

function applyBrowseSearch(value) {
  const searchTerm = value.toLowerCase().trim();
  allMessages.querySelectorAll('.note').forEach(note => {
    note.hidden = !note.textContent.toLowerCase().includes(searchTerm);
  });
}

browseSearch.addEventListener('input', event => applyBrowseSearch(event.target.value));