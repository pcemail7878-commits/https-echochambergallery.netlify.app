(() => {
  const config = window.ECHO_SUPABASE_CONFIG || {};
  const authButton = document.getElementById("authButton");
  const notice = document.getElementById("notice");
  const modal = document.getElementById("modalBackdrop");
  const form = document.getElementById("modalForm");
  const grid = document.getElementById("grid");
  const profileBackdrop = document.getElementById("profileBackdrop");
  const profileGallery = document.getElementById("profileGallery");
  const sectionsById = new Map();
  const configReady = Boolean(config.url && config.publishableKey && window.supabase?.createClient);

  function toast(message) {
    notice.textContent = message;
    notice.classList.add("show");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => notice.classList.remove("show"), 3200);
  }

  if (!configReady) {
    authButton.addEventListener("click", () => toast("Connect a Supabase project to turn on Google sign-in."));
    return;
  }

  const client = window.supabase.createClient(config.url, config.publishableKey);
  let signedInUser = null;

  function safeText(value) {
    return String(value || "").replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function addImageCard(record, publicUrl, authorName, sectionName) {
    if (record.id && document.querySelector('[data-remote-id="' + CSS.escape(record.id) + '"]')) return;
    const title = record.title || "A picture you saved";
    const category = record.category || "Places";
    const card = document.createElement("article");
    card.className = "card";
    card.dataset.category = category;
    card.dataset.title = title;
    if (record.section_id) card.dataset.sectionId = record.section_id;
    if (sectionName) card.dataset.sectionName = sectionName;
    if (record.id) card.dataset.remoteId = record.id;
    card.innerHTML = '<div class="card-image"><img loading="lazy" alt="' + safeText(title) + '" src="' + safeText(publicUrl) + '"><button class="save" aria-label="Save picture">♡</button></div><div class="card-meta"><h3 class="card-title">' + safeText(title) + '</h3><div class="card-foot"><span class="card-author"><i class="tiny-avatar">' + safeText((authorName || "C").slice(0, 1).toUpperCase()) + '</i> ' + safeText(authorName || "creator") + '</span><span class="tag">' + safeText(sectionName || category) + '</span></div></div>';
    grid.prepend(card);
    window.echoCards.unshift(card);
    card.querySelector(".save").addEventListener("click", event => {
      const button = event.currentTarget;
      button.classList.toggle("saved");
      button.textContent = button.classList.contains("saved") ? "♥" : "♡";
      toast("Saved on this device");
      window.echoFilterCards();
    });
    window.echoFilterCards();
  }

  function addSectionLink(section) {
    const list = document.getElementById("sideCollections");
    if ([...list.querySelectorAll(".collection-link")].some(link => link.dataset.sectionId === section.id)) return;
    const link = document.createElement("button");
    link.className = "collection-link";
    link.dataset.filter = section.category === "Other" ? section.name : section.category;
    link.dataset.sectionId = section.id;
    link.dataset.sectionName = section.name;
    link.innerHTML = '<i class="dot rose"></i>' + safeText(section.name);
    list.append(link);
    window.echoAddSectionOption(section);
  }

  function addSectionCard(section) {
    const { id, name, category } = section;
    const tag = category === "Other" ? name : category;
    const card = document.createElement("article");
    card.className = "card section-card";
    card.dataset.category = tag;
    card.dataset.title = name;
    card.dataset.isSectionCard = "true";
    card.dataset.sectionId = id;
    card.dataset.color = "true";
    card.style.setProperty("--tint", "#e8e1d6");
    card.style.setProperty("--tone", "#795641");
    card.innerHTML = '<div class="card-image"><div class="placeholder-art">✳<br>' + safeText(name) + '</div></div><div class="card-meta"><h3 class="card-title">' + safeText(name) + '</h3><div class="card-foot"><span class="tag">' + safeText(tag) + '</span><button class="section-open" type="button">Open section →</button></div></div>';
    grid.prepend(card);
    window.echoCards.unshift(card);
    addSectionLink({ id, name, category });
    window.echoFilterCards();
  }

  async function loadCommunity() {
    const [{ data: images, error: imageError }, { data: sections, error: sectionError }] = await Promise.all([
      client.from("echo_images").select("id,title,category,section_id,object_path,user_id,created_at").order("created_at", { ascending: false }).limit(100),
      client.from("echo_sections").select("id,name,category").order("created_at", { ascending: false }).limit(100)
    ]);
    if (imageError || sectionError) {
      console.error("Echo Chamber could not load saved community content.", imageError || sectionError);
      toast(imageError?.message?.includes("section_id")
        ? "Run the section update SQL in Supabase before using section uploads."
        : "The community board could not load. Check the Supabase setup steps.");
      return;
    }
    sectionsById.clear();
    (sections || []).forEach(section => sectionsById.set(section.id, section));
    window.echoSetSections(sections || []);
    for (const section of sections || []) addSectionLink(section);
    for (const image of images || []) {
      const { data } = client.storage.from("echo-images").getPublicUrl(image.object_path);
      const section = sectionsById.get(image.section_id);
      addImageCard(image, data.publicUrl, image.user_id === signedInUser?.id
        ? signedInUser.user_metadata?.full_name || signedInUser.user_metadata?.name || "you"
        : "community member", section?.name);
    }
  }

  function updateAuthButton(user) {
    signedInUser = user;
    authButton.textContent = user ? "Sign out" : "Sign in with Google";
    authButton.title = user ? "Signed in as " + (user.user_metadata?.full_name || user.email || "creator") : "Create an account or sign in with Google";
    const avatar = document.querySelector(".avatar");
    if (avatar) {
      avatar.textContent = user ? (user.user_metadata?.full_name || user.email || "C").slice(0, 1).toUpperCase() : "Y";
      avatar.title = user ? (user.user_metadata?.full_name || user.email || "Signed in") : "Your profile";
      avatar.setAttribute("aria-label", user ? "Open your profile" : "Sign in to see your profile");
    }
    if (!user) profileBackdrop.classList.remove("open");
  }

  function profileImage(record) {
    const { data } = client.storage.from("echo-images").getPublicUrl(record.object_path);
    const figure = document.createElement("figure");
    figure.className = "profile-picture";
    const image = document.createElement("img");
    image.src = data.publicUrl;
    image.alt = record.title || "Your uploaded picture";
    image.loading = "lazy";
    const caption = document.createElement("figcaption");
    caption.textContent = record.title || "A picture you saved";
    figure.append(image, caption);
    return figure;
  }

  async function openProfile() {
    if (!signedInUser) {
      toast("Sign in with Google to see your profile.");
      return;
    }
    const user = signedInUser;
    const fullName = user.user_metadata?.full_name || user.user_metadata?.name || "Your profile";
    document.getElementById("profileName").textContent = fullName;
    document.getElementById("profileEmail").textContent = user.email || "Signed in with Google";
    document.getElementById("profileAvatar").textContent = fullName.slice(0, 1).toUpperCase();
    document.getElementById("profileCount").textContent = "…";
    profileGallery.replaceChildren();
    profileGallery.textContent = "Loading your pictures…";
    profileBackdrop.classList.add("open");

    const { data, error, count } = await client.from("echo_images")
      .select("id,title,section_id,object_path,created_at", { count: "exact" })
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(60);
    if (error) {
      profileGallery.textContent = "Your pictures could not load right now.";
      document.getElementById("profileCount").textContent = "0";
      console.error("Echo Chamber profile pictures could not load.", error);
      return;
    }
    const pictures = data || [];
    document.getElementById("profileCount").textContent = String(count ?? pictures.length);
    profileGallery.replaceChildren();
    if (!pictures.length) {
      profileGallery.textContent = "You have not added any pictures yet. Open a section and add your first one.";
      return;
    }
    pictures.forEach(record => profileGallery.append(profileImage(record)));
  }

  window.echoOpenProfile = openProfile;
  document.getElementById("profileSignOut").addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) toast("Could not sign out. Try again.");
    else toast("You are signed out");
  });

  authButton.addEventListener("click", async () => {
    if (signedInUser) {
      const { error } = await client.auth.signOut();
      if (error) toast("Could not sign out. Try again.");
      else toast("You are signed out");
      return;
    }
    const redirectTo = window.location.origin + window.location.pathname;
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo }
    });
    if (error) toast("Google sign-in could not start. Check the OAuth setup.");
  });

  client.auth.onAuthStateChange((_event, session) => {
    updateAuthButton(session?.user || null);
    if (session?.user) loadCommunity();
  });
  client.auth.getSession().then(({ data }) => {
    updateAuthButton(data.session?.user || null);
    loadCommunity();
  });

  form.addEventListener("submit", async event => {
    const modalTitle = document.getElementById("modalTitle").textContent;
    if (!["Add a picture", "Make a section"].includes(modalTitle)) return;
    if (!signedInUser) {
      event.preventDefault();
      event.stopImmediatePropagation();
      toast("Sign in with Google before adding to the shared board.");
      return;
    }

    if (modalTitle === "Make a section") {
      event.preventDefault();
      event.stopImmediatePropagation();
      const name = document.getElementById("nameInput").value.trim();
      const category = document.getElementById("categoryInput").value;
      const { data: section, error } = await client.from("echo_sections").insert({
        owner_id: signedInUser.id,
        name,
        category
      }).select("id,name,category").single();
      if (error) {
        toast("That section could not be saved. Check the Supabase setup.");
        console.error("Echo Chamber section save failed.", error);
      } else {
        sectionsById.set(section.id, section);
        addSectionCard(section);
        modal.classList.remove("open");
        form.reset();
        window.echoOpenSection(section);
        toast("Your section is ready for the community");
      }
      return;
    }

    event.preventDefault();
    event.stopImmediatePropagation();
    const file = document.getElementById("imageInput").files[0];
    const title = document.getElementById("nameInput").value.trim();
    const chosenCategory = document.getElementById("categoryInput").value;
    const sectionSelect = document.getElementById("sectionSelect");
    const selectedValue = sectionSelect.value;
    const isCategorySection = selectedValue.startsWith("category:");
    const sectionId = isCategorySection ? null : selectedValue || null;
    const selectedSection = sectionsById.get(sectionId);
    const categoryOption = isCategorySection ? sectionSelect.selectedOptions[0] : null;
    const category = selectedSection?.category || categoryOption?.dataset.category || (chosenCategory === "Other" ? "Places" : chosenCategory);
    const uploadSection = selectedSection || (categoryOption ? {
      id: "",
      name: categoryOption.dataset.sectionName || categoryOption.textContent,
      category
    } : null);
    if (!file || !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      toast("Choose a JPG, PNG, WebP, or GIF image.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast("Please choose an image smaller than 5 MB.");
      return;
    }
    const extension = (file.name.split(".").pop() || "jpg").replace(/[^a-zA-Z0-9]/g, "").slice(0, 8) || "jpg";
    const objectPath = signedInUser.id + "/" + crypto.randomUUID() + "." + extension;
    const submitButton = document.getElementById("submitModal");
    submitButton.disabled = true;
    submitButton.textContent = "Uploading…";
    const { error: uploadError } = await client.storage.from("echo-images").upload(objectPath, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false
    });
    if (uploadError) {
      submitButton.disabled = false;
      submitButton.textContent = "Add picture";
      toast("Upload failed. Check your Storage setup and try again.");
      console.error("Echo Chamber image upload failed.", uploadError);
      return;
    }
    const { data: row, error: rowError } = await client.from("echo_images").insert({
      user_id: signedInUser.id,
      title: title || "A picture you saved",
      category,
      section_id: sectionId,
      object_path: objectPath
    }).select("id,title,category,section_id,object_path,user_id,created_at").single();
    if (rowError) {
      await client.storage.from("echo-images").remove([objectPath]);
      submitButton.disabled = false;
      submitButton.textContent = "Add picture";
      toast("The picture uploaded, but its board post could not be saved.");
      console.error("Echo Chamber image record failed.", rowError);
      return;
    }
    const { data: publicFile } = client.storage.from("echo-images").getPublicUrl(objectPath);
    addImageCard(row, publicFile.publicUrl, signedInUser.user_metadata?.full_name || signedInUser.user_metadata?.name || "you", uploadSection?.name);
    if (uploadSection) window.echoOpenSection(uploadSection);
    submitButton.disabled = false;
    submitButton.textContent = "Add picture";
    modal.classList.remove("open");
    form.reset();
    toast("Picture added to the shared board");
  }, true);
})();
