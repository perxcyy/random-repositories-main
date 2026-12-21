import {
  auth,
  db,
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  onAuthStateChanged,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  signInAnonymously
} from './firebase.js?v=20261221-landing';

function spotifySearchUrl(title, artist) {
  return `https://open.spotify.com/search/${encodeURIComponent(`${title} ${artist}`.trim())}`;
}

function appendSong(parent, song) {
  if (!song?.title) return;
  const link = document.createElement('a');
  link.className = 'social-song';
  link.href = spotifySearchUrl(song.title, song.artist || '');
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = `♫ ${song.title}${song.artist ? ` — ${song.artist}` : ''}`;
  parent.append(link);
}

export function createTrendCard(id, trend, owner = false) {
  const card = document.createElement('article');
  const content = document.createElement('div');
  const message = document.createElement('p');
  card.className = 'note social-post trend-post';
  card.tabIndex = 0;
  card.setAttribute('role', 'button');
  card.setAttribute('aria-haspopup', 'dialog');
  card.dataset.postId = id;
  card.dataset.previewUrl = trend.previewUrl || '';
  card.dataset.songTitle = trend.songTitle || '';
  card.dataset.songArtist = trend.songArtist || '';
  card.dataset.artworkUrl = trend.artworkUrl || '';
  card.dataset.trackUrl = trend.trackUrl || spotifySearchUrl(trend.songTitle || '', trend.songArtist || '');
  message.className = 'message';
  message.textContent = trend.message || '';
  content.append(message);
  card.append(content);
  if (trend.songTitle) {
    const song = document.createElement('div');
    song.className = 'song';
    song.textContent = `${trend.songTitle}${trend.songArtist ? ` - ${trend.songArtist}` : ''}`;
    card.append(song);
  }
  if (trend.showUsername && trend.authorName) {
    const author = document.createElement('div');
    author.className = 'social-author';
    author.textContent = trend.authorName;
    card.append(author);
  }
  const meta = document.createElement('div');
  meta.className = 'social-post-meta';
  meta.textContent = owner
    ? trend.visibility === 'private' ? 'Your trends · Only you can see this' : 'Your trends'
    : 'Trend';
  card.append(meta);
  attachEngagement(card, doc(db, 'trends', id), trend);
  return card;
}

export function attachEngagement(card, postRef, post) {
  card.classList.add('has-engagement');
  card.dataset.postPath = postRef.path;
  card.dataset.allowTextComments = String(post.allowTextComments !== false);
  card.dataset.allowMusicComments = String(post.allowMusicComments === true);
  const actions = document.createElement('div');
  const likeButton = document.createElement('button');
  const replyButton = document.createElement('button');
  const status = document.createElement('p');
  const replies = document.createElement('section');
  actions.className = 'social-actions';
  actions.addEventListener('click', event => event.stopPropagation());
  likeButton.className = 'social-action';
  likeButton.type = 'button';
  likeButton.setAttribute('aria-pressed', 'false');
  likeButton.setAttribute('aria-label', 'Like');
  replyButton.className = 'social-action';
  replyButton.type = 'button';
  replyButton.textContent = '↩';
  replyButton.setAttribute('aria-label', 'Reply to this post');
  replyButton.setAttribute('aria-expanded', 'false');
  status.className = 'social-status';
  status.setAttribute('role', 'status');
  status.hidden = true;
  replies.className = 'social-replies';
  replies.hidden = true;

  actions.append(likeButton, replyButton);
  card.append(actions, replies, status);
  const likesRef = collection(postRef, 'likes');
  let liked = false;
  let likeCount = 0;
  let likedBy = new Set();
  let currentUid = auth.currentUser?.uid || '';
  let unsubscribeReplies = null;
  let cleanedUp = false;

  function updateLikeButton() {
    likeButton.textContent = `${liked ? '♥' : '♡'}${likeCount ? ` ${likeCount}` : ''}`;
    likeButton.setAttribute('aria-pressed', String(liked));
    likeButton.setAttribute('aria-label', `${liked ? 'Unlike' : 'Like'}${likeCount ? `, ${likeCount} likes` : ''}`);
    likeButton.classList.toggle('is-liked', liked);
  }

  function updateReplyButton(count = 0) {
    replyButton.textContent = `↩${count ? ` ${count}` : ''}`;
    replyButton.setAttribute('aria-label', count ? `${count} replies` : 'Reply to this post');
  }

  const unsubscribeLikes = onSnapshot(likesRef, snapshot => {
    likeCount = snapshot.size;
    likedBy = new Set(snapshot.docs.map(item => item.id));
    liked = Boolean(currentUid && likedBy.has(currentUid));
    updateLikeButton();
  }, error => {
    console.error('Unable to load post likes:', error);
    status.textContent = 'Likes are unavailable right now.';
    status.hidden = false;
  });

  const unsubscribeAuth = onAuthStateChanged(auth, user => {
    currentUid = user?.uid || '';
    liked = Boolean(currentUid && likedBy.has(currentUid));
    updateLikeButton();
  });

  likeButton.addEventListener('click', async () => {
    status.hidden = true;
    try {
      if (!auth.currentUser) await signInAnonymously(auth);
      const user = auth.currentUser;
      if (!user) throw new Error('Authentication was not available.');
      const likeRef = doc(likesRef, user.uid);
      if (liked) {
        await deleteDoc(likeRef);
      } else {
        await setDoc(likeRef, { createdAt: serverTimestamp() });
      }
    } catch (error) {
      console.error('Unable to update post like:', error);
      status.textContent = 'Your like could not be saved. Please try again.';
      status.hidden = false;
    }
  });

  replyButton.addEventListener('click', () => {
    replies.hidden = !replies.hidden;
    replyButton.setAttribute('aria-expanded', String(!replies.hidden));
    if (!replies.hidden && !unsubscribeReplies) {
      unsubscribeReplies = onSnapshot(
        query(collection(postRef, 'comments'), orderBy('createdAt', 'asc')),
        snapshot => {
          updateReplyButton(snapshot.size);
          renderReplies(snapshot.docs, replies, postRef, post, status);
        },
        error => {
          console.error('Unable to load post replies:', error);
          status.textContent = 'Replies are unavailable right now.';
          status.hidden = false;
        }
      );
    }
  });

  function cleanup() {
    if (cleanedUp) return;
    cleanedUp = true;
    unsubscribeLikes();
    unsubscribeAuth();
    if (unsubscribeReplies) unsubscribeReplies();
  }

  card.addEventListener('DOMNodeRemoved', cleanup, { once: true });
  return cleanup;
}

function renderReplies(documents, container, postRef, post, status) {
  const existingForm = container.querySelector('.reply-form');
  const form = existingForm || createReplyForm(postRef, post, status);
  const replies = document.createElement('div');
  replies.className = 'social-reply-list';
  documents.forEach(snapshot => {
    const reply = snapshot.data();
    const item = document.createElement('article');
    const text = document.createElement('p');
    const name = document.createElement('strong');
    item.className = 'social-reply';
    name.textContent = 'Anonymous';
    item.append(name);
    if (reply.message) {
      text.textContent = reply.message;
      item.append(text);
    }
    appendSong(item, { title: reply.songTitle, artist: reply.songArtist });
    item.append(createReplyVotes(snapshot.ref, status));
    replies.append(item);
  });
  container.replaceChildren(replies, form);
}

function createReplyVotes(replyRef, status) {
  const controls = document.createElement('div');
  const likeButton = document.createElement('button');
  const dislikeButton = document.createElement('button');
  const votesRef = collection(replyRef, 'votes');
  const votes = new Map();
  let currentUid = auth.currentUser?.uid || '';
  let unsubscribeVotes;
  let cleanedUp = false;
  controls.className = 'reply-votes';
  likeButton.type = 'button';
  dislikeButton.type = 'button';
  likeButton.className = 'reply-vote';
  dislikeButton.className = 'reply-vote';
  controls.append(likeButton, dislikeButton);

  function render() {
    let likes = 0;
    let dislikes = 0;
    votes.forEach(value => {
      if (value === 'like') likes += 1;
      if (value === 'dislike') dislikes += 1;
    });
    const ownVote = votes.get(currentUid);
    likeButton.textContent = `${ownVote === 'like' ? '♥' : '♡'}${likes ? ` ${likes}` : ''}`;
    dislikeButton.textContent = `↓${dislikes ? ` ${dislikes}` : ''}`;
    likeButton.setAttribute('aria-label', `Like reply${likes ? `, ${likes} likes` : ''}`);
    dislikeButton.setAttribute('aria-label', `Dislike reply${dislikes ? `, ${dislikes} dislikes` : ''}`);
    likeButton.setAttribute('aria-pressed', String(ownVote === 'like'));
    dislikeButton.setAttribute('aria-pressed', String(ownVote === 'dislike'));
    likeButton.classList.toggle('is-selected', ownVote === 'like');
    dislikeButton.classList.toggle('is-selected', ownVote === 'dislike');
  }

  unsubscribeVotes = onSnapshot(votesRef, snapshot => {
    votes.clear();
    snapshot.docs.forEach(vote => votes.set(vote.id, vote.data().value));
    render();
  }, error => {
    console.error('Unable to load reply votes:', error);
    status.textContent = 'Reply reactions are unavailable right now.';
    status.hidden = false;
  });
  const unsubscribeAuth = onAuthStateChanged(auth, user => {
    currentUid = user?.uid || '';
    render();
  });

  async function castVote(value) {
    status.hidden = true;
    try {
      if (!auth.currentUser) await signInAnonymously(auth);
      const user = auth.currentUser;
      if (!user) throw new Error('Authentication was not available.');
      const voteRef = doc(votesRef, user.uid);
      if (votes.get(user.uid) === value) {
        await deleteDoc(voteRef);
      } else {
        await setDoc(voteRef, { value, createdAt: serverTimestamp() });
      }
    } catch (error) {
      console.error('Unable to save reply reaction:', error);
      status.textContent = 'Your reply reaction could not be saved. Please try again.';
      status.hidden = false;
    }
  }

  likeButton.addEventListener('click', () => castVote('like'));
  dislikeButton.addEventListener('click', () => castVote('dislike'));
  controls.addEventListener('DOMNodeRemoved', () => {
    if (cleanedUp) return;
    cleanedUp = true;
    unsubscribeVotes();
    unsubscribeAuth();
  }, { once: true });

  return controls;
}

function createReplyForm(postRef, post, status) {
  const form = document.createElement('form');
  const textEnabled = post.allowTextComments !== false;
  const musicEnabled = post.allowMusicComments === true;
  const searchResults = document.createElement('div');
  let selectedTrack = null;
  form.className = 'reply-form';
  if (textEnabled) {
    const text = document.createElement('textarea');
    text.name = 'message';
    text.maxLength = 1000;
    text.placeholder = 'Write a reply...';
    text.setAttribute('aria-label', 'Write a reply');
    form.append(text);
  }
  if (musicEnabled) {
    const search = document.createElement('input');
    const selected = document.createElement('p');
    search.type = 'search';
    search.placeholder = 'Search for a song...';
    search.setAttribute('aria-label', 'Search for a song');
    searchResults.className = 'reply-song-results';
    selected.className = 'reply-song-selected';
    selected.textContent = 'No song selected';
    let timer;
    search.addEventListener('input', () => {
      window.clearTimeout(timer);
      const term = search.value.trim();
      if (term.length < 2) {
        searchResults.textContent = term ? 'Type at least 2 characters to search.' : '';
        return;
      }
      searchResults.textContent = 'Searching...';
      timer = window.setTimeout(async () => {
        try {
          const response = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(term)}&entity=song&limit=5`);
          if (!response.ok) throw new Error('Song search unavailable');
          const data = await response.json();
          searchResults.replaceChildren();
          if (!data.results.length) {
            searchResults.textContent = 'No songs found.';
            return;
          }
          data.results.forEach(track => {
            const option = document.createElement('button');
            option.type = 'button';
            option.className = 'reply-song-option';
            option.textContent = `${track.trackName} — ${track.artistName}`;
            option.addEventListener('click', () => {
              selectedTrack = track;
              selected.textContent = option.textContent;
              searchResults.replaceChildren();
            });
            searchResults.append(option);
          });
        } catch (error) {
          console.error('Unable to search for reply songs:', error);
          searchResults.textContent = 'Song search is unavailable. Please try again.';
        }
      }, 300);
    });
    form.append(search, selected, searchResults);
  }
  const submit = document.createElement('button');
  submit.className = 'primary';
  submit.type = 'submit';
  submit.textContent = 'Send reply';
  form.append(submit);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const message = textEnabled ? form.elements.message.value.trim() : '';
    if (!message && !selectedTrack) {
      status.textContent = musicEnabled ? 'Write a reply or select a song.' : 'Write a reply first.';
      status.hidden = false;
      return;
    }
    submit.disabled = true;
    status.hidden = true;
    try {
      if (!auth.currentUser) await signInAnonymously(auth);
      const reply = { createdAt: serverTimestamp(), authorName: 'Anonymous' };
      if (message) reply.message = message;
      if (selectedTrack) {
        reply.songTitle = selectedTrack.trackName || '';
        reply.songArtist = selectedTrack.artistName || '';
        reply.trackUrl = selectedTrack.trackViewUrl || '';
      }
      await addDoc(collection(postRef, 'comments'), reply);
      form.reset();
      selectedTrack = null;
      const selected = form.querySelector('.reply-song-selected');
      if (selected) selected.textContent = 'No song selected';
      searchResults.replaceChildren();
    } catch (error) {
      console.error('Unable to save reply:', error);
      status.textContent = 'Your reply could not be saved. Please try again.';
      status.hidden = false;
    } finally {
      submit.disabled = false;
    }
  });
  return form;
}
