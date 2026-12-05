(() => {
  const grid = document.getElementById("grid");
  const search = document.getElementById("search");
  const chips = [...document.querySelectorAll(".chip")];
  const cards = [...document.querySelectorAll(".card")];
  const modal = document.getElementById("modalBackdrop");
  const profileModal = document.getElementById("profileBackdrop");
  const boardTitle = document.getElementById("boardTitle");
  const addPictureButton = document.getElementById("addPictureButton");
  const sideCollections = document.getElementById("sideCollections");
  const notice = document.getElementById("notice");
  const sectionSelect = document.getElementById("sectionSelect");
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

  function openModal(which) {
    const title = document.getElementById("modalTitle");
    modal.classList.add("open");
    document.getElementById("nameInput").value = "";
    document.getElementById("emailInput").value = "";
    document.getElementById("imageInput").value = "";
    document.getElementById("emailField").hidden = which !== "invite";
    document.getElementById("imageField").hidden = which !== "image";
    document.getElementById("sectionField").hidden = which !== "image";
    document.getElementById("categoryField").hidden = which === "invite";
    document.getElementById("modalTitle").textContent = which === "section" ? "Make a section" : which === "image" ? "Add a picture" : "Invite a creator";
    document.getElementById("modalDesc").textContent = which === "section"
      ? "Give your corner of Echo Chamber a name. You can always add more to it later."
      : which === "image"
        ? "Choose a section for your picture, add a caption, and share it with the community."
        : "Share a space with someone whose eye you love. They can add pictures and ideas with you.";
    document.getElementById("nameLabel").textContent = which === "section" ? "Section name" : which === "image" ? "Caption" : "Your name for this invitation";
    document.getElementById("nameInput").placeholder = which === "section" ? "e.g. Rainy day manga" : which === "image" ? "e.g. The sky looked painted" : "e.g. Old film club";
    document.getElementById("submitModal").textContent = which === "section" ? "Create section" : which === "image" ? "Add picture" : "Send invite";
    sectionSelect.value = activeSectionId || (activeSectionName ? `category:${activeFilter}` : "");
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
    const button = event.target.closest(".section-open");
    if (!button) return;
    const card = button.closest(".section-card");
    if (!card) return;
    openSection({ id: card.dataset.sectionId || "", name: card.dataset.title, category: card.dataset.category });
  });

  document.getElementById("clearFilters").addEventListener("click", () => {
    search.value = "";
    document.querySelectorAll("[data-nav]").forEach(button => button.classList.remove("active"));
    document.querySelector('[data-nav="For you"]').classList.add("active");
    setFilter("All");
  });

  document.querySelectorAll(".save").forEach(button => button.addEventListener("click", () => {
    button.classList.toggle("saved");
    button.textContent = button.classList.contains("saved") ? "♥" : "♡";
    button.setAttribute("aria-pressed", button.classList.contains("saved"));
    showNotice(button.classList.contains("saved") ? "Saved to your little collection" : "Removed from saved");
    if (savedOnly) filterCards();
  }));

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
    }
  });

  document.getElementById("modalForm").addEventListener("submit", event => {
    event.preventDefault();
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
      card.querySelector(".save").addEventListener("click", event => {
        event.currentTarget.classList.toggle("saved");
        event.currentTarget.textContent = event.currentTarget.classList.contains("saved") ? "♥" : "♡";
        filterCards();
      });
      grid.prepend(card);
      cards.unshift(card);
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
