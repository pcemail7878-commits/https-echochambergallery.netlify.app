(() => {
  const grid = document.getElementById("grid");
  const search = document.getElementById("search");
  const chips = [...document.querySelectorAll(".chip")];
  const cards = [...document.querySelectorAll(".card")];
  const modal = document.getElementById("modalBackdrop");
  const profileModal = document.getElementById("profileBackdrop");
  const pictureModal = document.getElementById("pictureBackdrop");
  const profileEditModal = document.getElementById("profileEditBackdrop");
  const boardTitle = document.getElementById("boardTitle");
  const addPictureButton = document.getElementById("addPictureButton");
  const sideCollections = document.getElementById("sideCollections");
  const notice = document.getElementById("notice");
  const sectionSelect = document.getElementById("sectionSelect");
  const inviteSectionSelect = document.getElementById("inviteSectionSelect");
  const SAVED_PICTURES_KEY = "echoChamber.savedPictures.v1";
  let activeFilter = "All";
  let activeSectionId = "";
  let activeSectionName = "";
  let savedOnly = false;

  function showNotice(message) {
    notice.textContent = message;
    notice.classList.add("show");
    clearTimeout(showNotice.timer);
    showNotice.timer = setTimeout(() => notice.classList.remove("show"), 2600);
  }

  function setHeading(name) {
    activeSectionName = name || "";
    boardTitle.textContent = activeSectionName || "Wandering around";
    addPictureButton.textContent = activeSectionName
      ? `＋ Add a picture to ${activeSectionName}`
      : "＋ Add a picture";
  }

  function filterCards() {
    const query = search.value.trim().toLowerCase();
    let visible = 0;
    cards.forEach(card => {
      const matchesSection = activeSectionId
        ? card.dataset.sectionId === activeSectionId && card.dataset.isSectionCard !== "true"
        : !activeSectionName || card.dataset.category === activeFilter;
      const matchesCategory = activeSectionId || activeSectionName
        ? matchesSection
        : activeFilter === "All" || card.dataset.category === activeFilter;
      const matchesQuery = `${card.dataset.title || ""} ${card.dataset.category || ""} ${card.dataset.sectionName || ""}`.toLowerCase().includes(query);
      const matchesSaved = !savedOnly || card.querySelector(".save")?.classList.contains("saved");
      const show = matchesCategory && matchesQuery && matchesSaved;
      card.style.display = show ? "" : "none";
      if (show) visible += 1;
    });
    document.getElementById("empty").style.display = visible ? "none" : "block";
  }

  function setFilter(filter, title) {
    activeFilter = filter || "All";
    activeSectionId = "";
    setHeading(title || "");
    savedOnly = false;
    chips.forEach(chip => chip.classList.toggle("selected", chip.dataset.filter === activeFilter));
    document.querySelector('[data-nav="Saved"]').classList.remove("active");
    filterCards();
  }

  function addSectionOption(section) {
    if (!section?.id || [...sectionSelect.options].some(option => option.value === section.id)) return;
    const option = document.createElement("option");
    option.value = section.id;
    option.textContent = section.name;
    option.dataset.category = section.category || "Other";
    sectionSelect.append(option);
    const inviteOption = option.cloneNode(true);
    inviteSectionSelect.append(inviteOption);
  }

  function openSection(section) {
    activeSectionId = section.id || "";
    activeFilter = section.category === "Other" ? section.name : (section.category || "All");
    savedOnly = false;
    setHeading(section.name);
    chips.forEach(chip => chip.classList.toggle("selected", chip.dataset.filter === activeFilter));
    document.querySelectorAll("[data-nav]").forEach(button => button.classList.remove("active"));
    filterCards();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function applyInviteRoute(sections) {
    const params = new URLSearchParams(window.location.search);
    const sectionId = params.get("section");
    const category = params.get("category");
    if (sectionId) {
      const section = (sections || []).find(item => item.id === sectionId);
      if (section) openSection(section);
      else showNotice("That section link may be out of date.");
    } else if (category) {
      const known = ["Manga", "History", "Nature", "Style"];
      if (known.includes(category)) setFilter(category);
    }
  }

  function pictureKey(card) {
    if (card.dataset.remoteId) return `post:${card.dataset.remoteId}`;
    const title = card.dataset.title || "picture";
    const image = card.querySelector(".card-image img")?.getAttribute("src") || card.querySelector(".placeholder-art")?.textContent || "art";
    const seed = `${title}|${image}`;
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i += 1) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);
    return `sample:${(hash >>> 0).toString(16)}:${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80)}`;
  }

  function getSavedPictureKeys() {
    try {
      const stored = JSON.parse(localStorage.getItem(SAVED_PICTURES_KEY) || "[]");
      return new Set(Array.isArray(stored) ? stored.filter(key => typeof key === "string") : []);
    } catch {
      return new Set();
    }
  }

  function syncSavedState(card) {
    if (!card || card.dataset.isSectionCard === "true") return;
    const button = card.querySelector(".save");
    if (!button) return;
    const saved = getSavedPictureKeys().has(pictureKey(card));
    button.classList.toggle("saved", saved);
    button.textContent = saved ? "♥" : "♡";
    button.setAttribute("aria-pressed", String(saved));
    button.setAttribute("aria-label", saved ? "Remove from saved" : "Save picture");
  }

  function toggleSavedPicture(card) {
    if (!card) return;
    const button = card.querySelector(".save");
    if (!button) return;
    const key = pictureKey(card);
    const savedKeys = getSavedPictureKeys();
    const shouldSave = !savedKeys.has(key);
    if (shouldSave) savedKeys.add(key);
    else savedKeys.delete(key);
    try {
      localStorage.setItem(SAVED_PICTURES_KEY, JSON.stringify([...savedKeys]));
    } catch (error) {
      console.error("Echo Chamber could not save this picture on this device.", error);
      showNotice("This browser could not save the picture. Check its storage settings.");
      return;
    }
    syncSavedState(card);
    showNotice(shouldSave ? "Saved to your little collection" : "Removed from saved");
    filterCards();
  }

  cards.forEach(syncSavedState);
  window.echoSyncSavedState = syncSavedState;

  function renderComments(comments) {
    const list = document.getElementById("pictureComments");
    list.replaceChildren();
    if (!comments?.length) {
      list.textContent = "No comments yet. You can be the first.";
      return;
    }
    comments.forEach(comment => {
      const item = document.createElement("article");
      item.className = "picture-comment";
      const author = document.createElement("strong");
      author.textContent = comment.creator_name || "Creator";
      const body = document.createElement("p");
      body.textContent = comment.body;
      item.append(author, body);
      list.append(item);
    });
  }

  async function openPicture(card) {
    const title = card.dataset.title || card.querySelector(".card-title")?.textContent || "A picture you saved";
    const image = card.querySelector(".card-image img");
    const preview = document.getElementById("picturePreview");
    preview.replaceChildren();
    if (image) {
      const largeImage = document.createElement("img");
      largeImage.src = image.currentSrc || image.src;
      largeImage.alt = image.alt || title;
      preview.append(largeImage);
    } else {
      const artwork = card.querySelector(".placeholder-art")?.cloneNode(true);
      if (artwork) preview.append(artwork);
    }
    document.getElementById("pictureTitle").textContent = title;
    const creatorName = card.querySelector(".card-author")?.textContent.trim() || "Echo Chamber creator";
    document.getElementById("pictureByline").textContent = `${creatorName} · ${card.querySelector(".tag")?.textContent || card.dataset.category || "Picture"}`;
    const creatorProfileButton = document.getElementById("pictureCreatorProfile");
    creatorProfileButton.hidden = !card.dataset.profileUserId;
    creatorProfileButton.dataset.userId = card.dataset.profileUserId || "";
    creatorProfileButton.dataset.creatorName = creatorName;
    const download = document.getElementById("pictureDownload");
    const imageUrl = image?.currentSrc || image?.src || "";
    download.href = imageUrl || "#";
    const extension = imageUrl.match(/\.(png|webp|gif|jpe?g)(?:[?#]|$)/i)?.[1]?.toLowerCase() || "jpg";
    download.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "echo-chamber-picture"}.${extension === "jpeg" ? "jpg" : extension}`;
    download.hidden = !image;
    const key = pictureKey(card);
    pictureModal.dataset.pictureKey = key;
    document.getElementById("pictureLikeCount").textContent = "…";
    document.getElementById("pictureLike").setAttribute("aria-pressed", "false");
    document.getElementById("pictureLike").disabled = !window.echoPictureApi?.getUser();
    document.getElementById("pictureCommentInput").disabled = !window.echoPictureApi?.getUser();
    document.querySelector("#pictureCommentForm button[type=submit]").disabled = !window.echoPictureApi?.getUser();
    document.getElementById("commentHint").textContent = window.echoPictureApi?.getUser() ? "Comments are public. Keep personal details private." : "Sign in to add a comment.";
    document.getElementById("pictureCommentInput").value = "";
    document.getElementById("pictureComments").textContent = "Loading comments…";
    pictureModal.classList.add("open");
    if (!window.echoPictureApi) {
      document.getElementById("pictureLikeCount").textContent = "0";
      document.getElementById("pictureComments").textContent = "Picture interactions need the Supabase database update.";
      return;
    }
    try {
      const state = await window.echoPictureApi.load(key);
      if (pictureModal.dataset.pictureKey !== key) return;
      const likeButton = document.getElementById("pictureLike");
      likeButton.setAttribute("aria-pressed", String(state.liked));
      likeButton.innerHTML = `${state.liked ? "♥ Liked" : "♡ Like"} <span id="pictureLikeCount">${state.likes}</span>`;
      renderComments(state.comments);
    } catch (error) {
      document.getElementById("pictureLikeCount").textContent = "0";
      document.getElementById("pictureComments").textContent = "Could not load comments. Run the picture interactions SQL migration in Supabase, then refresh.";
      console.error("Echo Chamber picture interactions could not load.", error);
    }
  }

  window.echoOpenPicture = openPicture;

  document.getElementById("pictureLike").addEventListener("click", async () => {
    const api = window.echoPictureApi;
    if (!api?.getUser()) return showNotice("Sign in with Google to like pictures.");
    const button = document.getElementById("pictureLike");
    button.disabled = true;
    try {
      const state = await api.toggleLike(pictureModal.dataset.pictureKey);
      button.setAttribute("aria-pressed", String(state.liked));
      button.innerHTML = `${state.liked ? "♥ Liked" : "♡ Like"} <span id="pictureLikeCount">${state.likes}</span>`;
    } catch (error) {
      showNotice("Your like could not be saved. Check the Supabase migration.");
      console.error("Echo Chamber picture like failed.", error);
    } finally { button.disabled = false; }
  });

  document.getElementById("pictureCommentForm").addEventListener("submit", async event => {
    event.preventDefault();
    const api = window.echoPictureApi;
    const input = document.getElementById("pictureCommentInput");
    const body = input.value.trim();
    if (!api?.getUser()) return showNotice("Sign in with Google before commenting.");
    if (!body) return;
    const submit = event.currentTarget.querySelector("button[type=submit]");
    submit.disabled = true;
    try {
      const comments = await api.addComment(pictureModal.dataset.pictureKey, body);
      input.value = "";
      renderComments(comments);
      showNotice("Comment added");
    } catch (error) {
      showNotice("Your comment could not be saved. Check the Supabase migration.");
      console.error("Echo Chamber comment save failed.", error);
    } finally { submit.disabled = !api.getUser(); }
  });

  document.getElementById("pictureDownload").addEventListener("click", async event => {
    const link = event.currentTarget;
    if (!link.href || link.getAttribute("href") === "#") return event.preventDefault();
    event.preventDefault();
    try {
      const response = await fetch(link.href, { mode: "cors" });
      if (!response.ok) throw new Error("Image download was rejected");
      const blobUrl = URL.createObjectURL(await response.blob());
      const temporary = document.createElement("a");
      temporary.href = blobUrl;
      temporary.download = link.download;
      document.body.append(temporary);
      temporary.click();
      temporary.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
    } catch (_) {
      const newTab = window.open(link.href, "_blank", "noopener");
      if (!newTab) showNotice("Your browser blocked the image tab. Open the picture and save it from there.");
      else showNotice("Image opened in a new tab. Use your browser’s save image option.");
    }
  });

  document.getElementById("closePicture").addEventListener("click", () => pictureModal.classList.remove("open"));
  document.getElementById("pictureCreatorProfile").addEventListener("click", event => {
    const button = event.currentTarget;
    pictureModal.classList.remove("open");
    window.echoOpenProfile?.(button.dataset.userId, button.dataset.creatorName);
  });
  pictureModal.addEventListener("click", event => { if (event.target === pictureModal) pictureModal.classList.remove("open"); });
  document.getElementById("closeProfileEdit").addEventListener("click", () => profileEditModal.classList.remove("open"));
  document.getElementById("cancelProfileEdit").addEventListener("click", () => profileEditModal.classList.remove("open"));
  profileEditModal.addEventListener("click", event => { if (event.target === profileEditModal) profileEditModal.classList.remove("open"); });
  const editProfileButton = document.createElement("button");
  editProfileButton.type = "button";
  editProfileButton.className = "primary";
  editProfileButton.textContent = "Edit profile";
  editProfileButton.style.marginTop = "14px";
  const profileBio = document.createElement("p");
  profileBio.className = "profile-bio";
  profileBio.textContent = "";
  const profileInterests = document.createElement("p");
  profileInterests.className = "profile-bio profile-interests";
  document.querySelector(".profile-header").after(profileBio, profileInterests, editProfileButton);
  window.echoEditProfileButton = editProfileButton;
  editProfileButton.addEventListener("click", () => {
    if (!window.echoProfileEditor) return showNotice("Profile editing is not connected yet.");
    window.echoProfileEditor.open();
    profileEditModal.classList.add("open");
  });

  function openModal(which) {
    const title = document.getElementById("modalTitle");
    modal.classList.add("open");
    document.getElementById("nameInput").value = "";
    document.getElementById("inviteLinkInput").value = "";
    document.getElementById("inviteLinkField").hidden = true;
    document.getElementById("nameField").hidden = which === "invite";
    document.getElementById("nameInput").required = which !== "invite";
    document.getElementById("imageInput").value = "";
    document.getElementById("inviteSectionField").hidden = which !== "invite";
    document.getElementById("imageField").hidden = which !== "image";
    document.getElementById("sectionField").hidden = which !== "image";
    document.getElementById("categoryField").hidden = which === "invite";
    document.getElementById("modalTitle").textContent = which === "section" ? "Make a section" : which === "image" ? "Add a picture" : "Invite a creator";
    document.getElementById("modalDesc").textContent = which === "section"
      ? "Give your corner of Echo Chamber a name. You can always add more to it later."
      : which === "image"
        ? "Choose a section for your picture, add a caption, and share it with the community."
        : "Choose a section and copy a link to share. Anyone with the link can view it; signed-in creators can add pictures.";
    document.getElementById("nameLabel").textContent = which === "section" ? "Section name" : which === "image" ? "Caption" : "Your name for this invitation";
    document.getElementById("nameInput").placeholder = which === "section" ? "e.g. Rainy day manga" : which === "image" ? "e.g. The sky looked painted" : "e.g. Old film club";
    document.getElementById("submitModal").textContent = which === "section" ? "Create section" : which === "image" ? "Add picture" : "Copy invite link";
    sectionSelect.value = activeSectionId || (activeSectionName ? `category:${activeFilter}` : "");
    inviteSectionSelect.value = activeSectionId || (activeSectionName ? `category:${activeFilter}` : "");
    if (activeSectionId) {
      const option = sectionSelect.selectedOptions[0];
      if (option?.dataset.category && option.dataset.category !== "Other") {
        document.getElementById("categoryInput").value = option.dataset.category;
      }
    }
    setTimeout(() => document.getElementById("nameInput").focus(), 40);
  }

  window.echoCards = cards;
  window.echoFilterCards = filterCards;
  window.echoSetFilter = setFilter;
  window.echoOpenSection = openSection;
  window.echoAddSectionOption = addSectionOption;
  window.echoSetSections = sections => (sections || []).forEach(addSectionOption);
  window.echoApplyInviteRoute = applyInviteRoute;
  window.echoActiveSectionId = () => activeSectionId;
  window.echoShowNotice = showNotice;
  window.openEchoModal = openModal;

  search.addEventListener("input", filterCards);
  chips.forEach(chip => chip.addEventListener("click", () => setFilter(chip.dataset.filter)));
  sideCollections.addEventListener("click", event => {
    const link = event.target.closest(".collection-link");
    if (!link) return;
    if (link.dataset.sectionId) {
      const option = [...sectionSelect.options].find(item => item.value === link.dataset.sectionId);
      openSection({ id: link.dataset.sectionId, name: link.dataset.sectionName || link.textContent.trim(), category: option?.dataset.category || link.dataset.filter });
      return;
    }
    setFilter(link.dataset.filter, link.dataset.sectionName || link.textContent.trim());
  });
  grid.addEventListener("click", event => {
    const saveButton = event.target.closest(".save");
    if (saveButton) {
      toggleSavedPicture(saveButton.closest(".card"));
      return;
    }
    const button = event.target.closest(".section-open");
    if (button) {
      const sectionCard = button.closest(".section-card");
      if (sectionCard) openSection({ id: sectionCard.dataset.sectionId || "", name: sectionCard.dataset.title, category: sectionCard.dataset.category });
      return;
    }
    if (event.target.closest("button,a") || event.target.closest(".section-card")) return;
    const card = event.target.closest(".card");
    if (card) openPicture(card);
  });

  grid.querySelectorAll(".card:not(.section-card)").forEach(card => {
    card.tabIndex = 0;
    card.addEventListener("keydown", event => {
      if ((event.key === "Enter" || event.key === " ") && event.target === card) {
        event.preventDefault();
        openPicture(card);
      }
    });
  });

  document.getElementById("clearFilters").addEventListener("click", () => {
    search.value = "";
    document.querySelectorAll("[data-nav]").forEach(button => button.classList.remove("active"));
    document.querySelector('[data-nav="For you"]').classList.add("active");
    setFilter("All");
  });

  document.querySelectorAll("[data-nav]").forEach(button => button.addEventListener("click", () => {
    document.querySelectorAll("[data-nav]").forEach(item => item.classList.toggle("active", item === button));
    activeSectionId = "";
    setHeading("");
    if (button.dataset.nav === "Saved") {
      savedOnly = true;
      activeFilter = "All";
      chips.forEach(chip => chip.classList.toggle("selected", chip.dataset.filter === "All"));
    } else {
      savedOnly = false;
      if (button.dataset.nav === "Explore") {
        activeFilter = "All";
        chips.forEach(chip => chip.classList.toggle("selected", chip.dataset.filter === "All"));
      }
    }
    filterCards();
  }));

  document.querySelectorAll("[data-open]").forEach(button => button.addEventListener("click", () => openModal(button.dataset.open)));
  document.getElementById("closeModal").addEventListener("click", () => modal.classList.remove("open"));
  document.getElementById("cancelModal").addEventListener("click", () => modal.classList.remove("open"));
  modal.addEventListener("click", event => { if (event.target === modal) modal.classList.remove("open"); });
  document.getElementById("closeProfile").addEventListener("click", () => profileModal.classList.remove("open"));
  profileModal.addEventListener("click", event => { if (event.target === profileModal) profileModal.classList.remove("open"); });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      modal.classList.remove("open");
      profileModal.classList.remove("open");
      pictureModal.classList.remove("open");
      profileEditModal.classList.remove("open");
    }
  });

  document.getElementById("modalForm").addEventListener("submit", async event => {
    event.preventDefault();
    if (document.getElementById("modalTitle").textContent === "Invite a creator") {
      const inviteUrl = new URL(window.location.href);
      inviteUrl.search = "";
      inviteUrl.hash = "";
      const chosen = inviteSectionSelect.value;
      if (chosen.startsWith("category:")) inviteUrl.searchParams.set("category", chosen.slice(9));
      else if (chosen) inviteUrl.searchParams.set("section", chosen);
      const linkField = document.getElementById("inviteLinkField");
      const linkInput = document.getElementById("inviteLinkInput");
      linkInput.value = inviteUrl.toString();
      linkField.hidden = false;
      try {
        await navigator.clipboard.writeText(linkInput.value);
        showNotice("Invite link copied. Send it to your creator.");
        document.getElementById("modalBackdrop").classList.remove("open");
      } catch {
        linkInput.focus();
        linkInput.select();
        showNotice("Your link is ready. Copy it from the box.");
      }
      return;
    }
    const name = document.getElementById("nameInput").value.trim();
    if (document.getElementById("modalTitle").textContent === "Add a picture") {
      const file = document.getElementById("imageInput").files[0];
      if (!file) return showNotice("Choose an image to add");
      const chosenCategory = document.getElementById("categoryInput").value;
      const selectedValue = sectionSelect.value;
      const sectionId = selectedValue.startsWith("category:") ? "" : selectedValue;
      const sectionOption = sectionSelect.selectedOptions[0];
      const category = sectionOption?.dataset.category || (chosenCategory === "Other" ? "Places" : chosenCategory);
      const sectionName = sectionOption?.dataset.sectionName || (sectionId ? sectionOption?.textContent : "");
      const title = name || "A picture you saved";
      const card = document.createElement("article");
      card.className = "card";
      card.dataset.category = category;
      card.dataset.title = title;
      card.dataset.sectionId = sectionId;
      card.innerHTML = `<div class="card-image"><img src="${URL.createObjectURL(file)}" alt=""><button class="save" aria-label="Save picture">♡</button></div><div class="card-meta"><h3 class="card-title"></h3><div class="card-foot"><span class="card-author"><i class="tiny-avatar">Y</i> you</span><span class="tag"></span></div></div>`;
      card.querySelector(".card-title").textContent = title;
      card.querySelector(".tag").textContent = sectionName || category;
      grid.prepend(card);
      cards.unshift(card);
      syncSavedState(card);
      modal.classList.remove("open");
      filterCards();
      showNotice("Picture added to your board");
      return;
    }
    if (document.getElementById("modalTitle").textContent === "Make a section") {
      const category = document.getElementById("categoryInput").value;
      const card = document.createElement("article");
      card.className = "card section-card";
      card.dataset.category = category === "Other" ? name : category;
      card.dataset.title = name;
      card.dataset.isSectionCard = "true";
      card.innerHTML = `<div class="card-image"><div class="placeholder-art">✳<br>${name.replace(/[&<>"']/g, "")}</div></div><div class="card-meta"><h3 class="card-title"></h3><button class="section-open" type="button">Open section →</button></div>`;
      card.querySelector(".card-title").textContent = name;
      card.dataset.sectionName = name;
      card.dataset.sectionId = "";
      grid.prepend(card);
      cards.unshift(card);
      modal.classList.remove("open");
      showNotice("Your section is ready");
    }
  });

  document.getElementById("profileButton").addEventListener("click", () => {
    if (window.echoOpenProfile) window.echoOpenProfile();
    else showNotice("Sign in with Google to see your profile.");
  });
})();
