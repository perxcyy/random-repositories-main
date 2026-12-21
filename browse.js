import { db, collection, query, orderBy, onSnapshot } from './firebase.js?v=20261221-landing';

const browseThemeToggle = document.getElementById('themeToggle');
const browseSearch = document.getElementById('browseSearch');
const allMessages = document.getElementById('allMessages');
const browseLabel = document.getElementById('browseLabel');
const browseTitle = document.getElementById('browseTitle');
const browseDescription = document.getElementById('browseDescription');
const browseWriteLink = document.getElementById('browseWriteLink');
const params = new URLSearchParams(window.location.search);
const profileUid = (params.get('u') || params.get('to') || '').trim();
const profileName = params.get('name')?.trim() || '';

if (profileUid) {
  browseLabel.textContent = 'ACCOUNT MESSAGES';
  browseTitle.textContent = profileName ? `Messages for ${profileName}` : 'Messages for this account';
  browseDescription.textContent = "All messages shown on this account's homepage wall.";
  const profileParams = new URLSearchParams({ u: profileUid });
  if (profileName) profileParams.set('name', profileName);
  browseWriteLink.href = `index.html?${profileParams}#write`;
}

if (localStorage.getItem('theme') !== 'light') {
  document.body.classList.add('dark');
  browseThemeToggle.textContent = '☀';
} else {
  browseThemeToggle.textContent = '☾';
}

browseThemeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  browseThemeToggle.textContent = isDark ? '☀' : '☾';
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

    allMessages.append(note);
  });

  applyBrowseSearch(browseSearch.value);
}

const messagesQuery = profileUid
  ? query(collection(db, 'users', profileUid, 'inbox'), orderBy('createdAt', 'desc'))
  : query(collection(db, 'messages'), orderBy('createdAt', 'desc'));

onSnapshot(
  messagesQuery,
  snapshot => {
    renderMessages(snapshot.docs.map(docSnap => docSnap.data()));
  },
  error => console.error(
    profileUid
      ? "Unable to load this account's messages from Firestore:"
      : 'Unable to load public messages from Firestore:',
    error
  )
);

function applyBrowseSearch(value) {
  const searchTerm = value.toLowerCase().trim();
  allMessages.querySelectorAll('.note').forEach(note => {
    note.hidden = !note.textContent.toLowerCase().includes(searchTerm);
  });
}

browseSearch.addEventListener('input', event => applyBrowseSearch(event.target.value));