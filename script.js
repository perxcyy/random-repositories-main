import {
  auth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously,
  signOut,
  onAuthStateChanged,
  db,
  collection,
  addDoc,
  serverTimestamp,
  query,
  orderBy,
  onSnapshot
} from "./firebase.js";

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
let isCreatingAccount = true;

accountTrigger.addEventListener('click', () => accountDialog.showModal());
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
  accountStatus.textContent = '';
});

accountForm.addEventListener('submit', async event => {
  event.preventDefault();
  accountStatus.textContent = '';
  accountSubmit.disabled = true;

  const email = accountForm.elements.email.value.trim();
  const password = accountForm.elements.password.value;

  try {
    if (isCreatingAccount) {
      await createUserWithEmailAndPassword(auth, email, password);
    } else {
      await signInWithEmailAndPassword(auth, email, password);
    }
  } catch (error) {
    const messages = {
      'auth/email-already-in-use': 'An account already uses this email. Try logging in.',
      'auth/invalid-credential': 'That email and password combination was not recognized.',
      'auth/invalid-email': 'Enter a valid email address.',
      'auth/operation-not-allowed': 'Email and password sign-in is not enabled for this Firebase project.',
      'auth/weak-password': 'Choose a password with at least 6 characters.'
    };
    accountStatus.textContent = messages[error.code] || 'We could not complete that request. Please try again.';
  } finally {
    accountSubmit.disabled = false;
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

onAuthStateChanged(auth, user => {
  const registeredUser = user && !user.isAnonymous;
  accountForm.hidden = Boolean(registeredUser);
  accountSignedIn.hidden = !registeredUser;
  accountUserEmail.textContent = user?.email || '';
  accountTrigger.textContent = registeredUser ? 'My account' : 'Account';
  if (user) accountStatus.textContent = '';
});

/* =================================
   LIGHT AND DARK MODE
================================= */

const themeToggle = document.getElementById('themeToggle');

const savedTheme = localStorage.getItem('theme');

if (savedTheme !== 'light') {
  document.body.classList.add('dark');
  themeToggle.textContent = '☀';
} else {
  themeToggle.textContent = '☾';
}

themeToggle.addEventListener('click', () => {
  document.body.classList.toggle('dark');

  const isDark = document.body.classList.contains('dark');

  themeToggle.textContent = isDark ? '☀' : '☾';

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
  trackUrl = ''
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

  const formattedDate = formatMessageDate(createdAt);
  if (formattedDate) {
    const timestamp = document.createElement('time');
    timestamp.className = 'note-time';
    timestamp.dateTime = createdAt?.toDate ? createdAt.toDate().toISOString() : new Date(createdAt).toISOString();
    timestamp.textContent = formattedDate;
    note.append(timestamp);
  }

  return note;
}

function createCarouselRow(rowNotes, prepend = false) {
  const row = document.createElement('div');
  const track = document.createElement('div');
  const group = document.createElement('div');

  row.className = 'carousel-row';
  row.tabIndex = 0;
  row.setAttribute('aria-label', 'Freedom wall message row');
  track.className = 'carousel-track';
  group.className = 'carousel-group';

  rowNotes.forEach(note => {
    group.append(note);
  });

  track.append(group);
  row.append(track);
  if (prepend) {
    notesContainer.prepend(row);
  } else {
    notesContainer.append(row);
  }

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

onSnapshot(
  query(collection(db, 'messages'), orderBy('createdAt', 'desc')),
  snapshot => {
    notesContainer.replaceChildren();
    const notes = snapshot.docs
      .map(document => document.data())
      .filter(message => typeof message.message === 'string' && message.message.trim())
      .map(message => createNoteCard(
        message.message,
        message.song || '',
        message.previewUrl || '',
        message.signoff || '',
        message.createdAt,
        message.songTitle || '',
        message.songArtist || '',
        message.artworkUrl || '',
        message.trackUrl || ''
      ));

    const rowCount = Math.min(3, notes.length);
    const rowNotes = Array.from({ length: rowCount }, () => []);
    notes.forEach((note, index) => {
      rowNotes[index % rowCount].push(note);
    });

    rowNotes.forEach(row => {
      createCarouselRow(row);
    });

    applyMessageSearch(searchInput.value);
  },
  error => console.error('Unable to load messages from Firestore:', error)
);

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

document.querySelectorAll('a[href="#write"]').forEach(trigger => {
  trigger.addEventListener('click', event => {
    event.preventDefault();
    messageDialog.showModal();
  });
});

if (window.location.hash === '#write') {
  messageDialog.showModal();
}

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

        result.addEventListener('click', () => {
          selectedSong.value = `${track.trackName} - ${track.artistName}`;
          selectedSongPreview.value = track.previewUrl || '';
          selectedSongTitle.value = track.trackName || '';
          selectedSongArtist.value = track.artistName || '';
          selectedSongArtwork.value = track.artworkUrl100 || track.artworkUrl60 || '';
          selectedSongLink.value = track.trackViewUrl || '';
          selectedSongLabel.textContent = selectedSong.value;
          clearSong.hidden = false;
          songLoopNote.hidden = !track.previewUrl;
          songPicker.hidden = true;
          document.getElementById('openSongPicker').setAttribute('aria-expanded', 'false');
        });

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
  if (previewUrl) {
    payload.previewUrl = previewUrl;
    payload.songTitle = songTitle;
    payload.songArtist = songArtist;
    payload.artworkUrl = artworkUrl;
    payload.trackUrl = trackUrl;
  }
  if (signoff) payload.signoff = signoff;

  messageSubmitButton.disabled = true;
  try {
    if (!auth.currentUser) await signInAnonymously(auth);
    await addDoc(collection(db, 'messages'), payload);
  } catch (error) {
    console.error('Unable to save message to Firestore:', error);
    const messages = {
      'auth/operation-not-allowed': 'Guest posting is disabled in Firebase. Enable Anonymous sign-in in Firebase Authentication.',
      'auth/admin-restricted-operation': 'Guest posting is restricted. Check your Firebase Authentication settings.',
      'auth/network-request-failed': 'Could not connect to Firebase. Check your internet connection and try again.',
      'permission-denied': 'Firestore rules rejected this post. Allow signed-in guest users to add messages.',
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
