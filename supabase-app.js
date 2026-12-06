(() => {
  const config = window.ECHO_SUPABASE_CONFIG || {};
  const authButton = document.getElementById("authButton");
  const notice = document.getElementById("notice");
  const modal = document.getElementById("modalBackdrop");
  const form = document.getElementById("modalForm");
  const grid = document.getElementById("grid");
  const profileBackdrop = document.getElementById("profileBackdrop");
  const profileGallery = document.getElementById("profileGallery");
  const profileEditBackdrop = document.getElementById("profileEditBackdrop");
  const profileEditForm = document.getElementById("profileEditForm");
  const sectionsById = new Map();
  const profilesByUserId = new Map();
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
  let ownProfile = null;

  function safeText(value) {
    return String(value || "").replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function addImageCard(record, publicUrl, authorName, sectionName, profile) {
    if (record.id && document.querySelector('[data-remote-id="' + CSS.escape(record.id) + '"]')) return;
    const title = record.title || "A picture you saved";
    const category = record.category || "Places";
    const card = document.createElement("article");
    card.className = "card";
    card.tabIndex = 0;
    card.setAttribute("aria-label", "Open picture: " + title);
    card.addEventListener("keydown", event => {
      if ((event.key === "Enter" || event.key === " ") && event.target === card) {
        event.preventDefault();
        window.echoOpenPicture?.(card);
      }
    });
    card.dataset.category = category;
    card.dataset.title = title;
    if (record.user_id) card.dataset.profileUserId = record.user_id;
    if (record.section_id) card.dataset.sectionId = record.section_id;
    if (sectionName) card.dataset.sectionName = sectionName;
    if (record.id) card.dataset.remoteId = record.id;
    card.innerHTML = '<div class="card-image"><img loading="lazy" alt="' + safeText(title) + '" src="' + safeText(publicUrl) + '"><button class="save" aria-label="Save picture">♡</button></div><div class="card-meta"><h3 class="card-title">' + safeText(title) + '</h3><div class="card-foot"><button type="button" class="card-author profile-link"><i class="tiny-avatar">' + safeText((authorName || "C").slice(0, 1).toUpperCase()) + '</i> ' + safeText(authorName || "creator") + '</button><span class="tag">' + safeText(sectionName || category) + '</span></div></div>';
    const author = card.querySelector(".card-author");
    if (record.user_id) {
      author.dataset.profileUserId = record.user_id;
      author.title = "View " + (authorName || "creator") + "'s profile";
      author.addEventListener("click", event => {
        event.stopPropagation();
        window.echoOpenProfile?.(record.user_id, authorName);
      });
    }
    if (profile?.avatar_path) {
      const { data: avatar } = client.storage.from("echo-avatars").getPublicUrl(profile.avatar_path);
      const icon = card.querySelector(".tiny-avatar");
      icon.replaceChildren();
      const photo = document.createElement("img");
      photo.src = avatar.publicUrl;
      photo.alt = "";
      photo.style.cssText = "width:100%;height:100%;border-radius:50%;object-fit:cover";
      icon.append(photo);
    }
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
    if (window.echoCards.some(card => card.dataset.isSectionCard === "true" && card.dataset.sectionId === id)) return;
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
    profilesByUserId.clear();
    const ids = [...new Set((images || []).map(image => image.user_id).filter(Boolean))];
    if (ids.length) {
      const { data: profiles, error: profileError } = await client.from("echo_profiles")
        .select("user_id,display_name,bio,interests,avatar_path").in("user_id", ids);
      if (!profileError) (profiles || []).forEach(profile => profilesByUserId.set(profile.user_id, profile));
    }
    (sections || []).forEach(section => sectionsById.set(section.id, section));
    window.echoSetSections(sections || []);
    for (const section of sections || []) addSectionCard(section);
    for (const image of images || []) {
      const { data } = client.storage.from("echo-images").getPublicUrl(image.object_path);
      const section = sectionsById.get(image.section_id);
      const profile = profilesByUserId.get(image.user_id);
      addImageCard(image, data.publicUrl, profile?.display_name || (image.user_id === signedInUser?.id
        ? signedInUser.user_metadata?.full_name || signedInUser.user_metadata?.name || "you"
        : "community member"), section?.name, profile);
    }
    window.echoApplyInviteRoute?.(sections || []);
  }

  async function loadPictureState(pictureKey) {
    const userId = signedInUser?.id;
    const [likes, comments, mine] = await Promise.all([
      client.from("echo_picture_likes").select("user_id", { count: "exact" }).eq("picture_key", pictureKey).limit(1),
      client.from("echo_picture_comments").select("id,creator_name,body,created_at").eq("picture_key", pictureKey).order("created_at", { ascending: true }).limit(100),
      userId ? client.from("echo_picture_likes").select("user_id").eq("picture_key", pictureKey).eq("user_id", userId).maybeSingle() : Promise.resolve({ data: null, error: null })
    ]);
    const error = likes.error || comments.error || mine.error;
    if (error) throw error;
    return { likes: likes.count || 0, liked: Boolean(mine.data), comments: comments.data || [] };
  }

  window.echoPictureApi = {
    getUser: () => signedInUser,
    load: loadPictureState,
    async toggleLike(pictureKey) {
      if (!signedInUser) throw new Error("Sign in required");
      const { data: existing, error: readError } = await client.from("echo_picture_likes")
        .select("user_id").eq("picture_key", pictureKey).eq("user_id", signedInUser.id).maybeSingle();
      if (readError) throw readError;
      const result = existing
        ? await client.from("echo_picture_likes").delete().eq("picture_key", pictureKey).eq("user_id", signedInUser.id)
        : await client.from("echo_picture_likes").insert({ picture_key: pictureKey, user_id: signedInUser.id });
      if (result.error) throw result.error;
      return loadPictureState(pictureKey);
    },
    async addComment(pictureKey, body) {
      if (!signedInUser) throw new Error("Sign in required");
      const profile = ownProfile || {};
      const creatorName = profile.display_name || signedInUser.user_metadata?.full_name || signedInUser.user_metadata?.name || "Echo Chamber creator";
      const { error } = await client.from("echo_picture_comments").insert({
        picture_key: pictureKey,
        user_id: signedInUser.id,
        creator_name: creatorName.slice(0, 40),
        body: body.trim().slice(0, 500)
      });
      if (error) throw error;
      const { data, error: loadError } = await client.from("echo_picture_comments")
        .select("id,creator_name,body,created_at").eq("picture_key", pictureKey).order("created_at", { ascending: true }).limit(100);
      if (loadError) throw loadError;
      return data || [];
    }
  };

  async function fetchProfile(userId) {
    const { data, error } = await client.from("echo_profiles")
      .select("user_id,display_name,bio,interests,avatar_path,updated_at").eq("user_id", userId).maybeSingle();
    if (error) throw error;
    return data;
  }

  function showProfilePhoto(profile) {
    const avatar = document.getElementById("profileAvatar");
    avatar.replaceChildren();
    if (profile?.avatar_path) {
      const { data } = client.storage.from("echo-avatars").getPublicUrl(profile.avatar_path);
      const photo = document.createElement("img");
      photo.className = "profile-photo";
      photo.src = data.publicUrl;
      photo.alt = "Profile picture";
      avatar.append(photo);
    } else {
      avatar.textContent = (profile?.display_name || "C").slice(0, 1).toUpperCase();
    }
  }

  const bioDisplay = document.querySelector(".profile-bio");
  const interestsDisplay = document.querySelector(".profile-interests");

  window.echoProfileEditor = {
    async open() {
      try {
        ownProfile = await fetchProfile(signedInUser.id) || {
          user_id: signedInUser.id,
          display_name: signedInUser.user_metadata?.full_name || signedInUser.user_metadata?.name || "Creator",
          bio: "",
          interests: "",
          avatar_path: null
        };
        document.getElementById("profileNameInput").value = ownProfile.display_name || "";
        document.getElementById("profileBioInput").value = ownProfile.bio || "";
        document.getElementById("profileInterestsInput").value = ownProfile.interests || "";
        document.getElementById("profilePhotoInput").value = "";
      } catch (error) {
        console.error("Echo Chamber profile could not load.", error);
        toast("Profile editing needs the picture interactions SQL migration first.");
      }
    }
  };

  profileEditForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!signedInUser) return toast("Sign in to edit your profile.");
    const saveButton = profileEditForm.querySelector("button[type=submit]");
    const file = document.getElementById("profilePhotoInput").files[0];
    const displayName = document.getElementById("profileNameInput").value.trim();
    const bio = document.getElementById("profileBioInput").value.trim();
    const interests = document.getElementById("profileInterestsInput").value.trim();
    if (!displayName) return toast("Choose a display name for your profile.");
    if (file && (! ["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 2 * 1024 * 1024)) {
      return toast("Choose a JPG, PNG, or WebP image under 2 MB.");
    }
    saveButton.disabled = true;
    saveButton.textContent = "Saving…";
    try {
      let avatarPath = ownProfile?.avatar_path || null;
      if (file) {
        const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
        avatarPath = `${signedInUser.id}/${crypto.randomUUID()}.${extension}`;
        const { error: uploadError } = await client.storage.from("echo-avatars").upload(avatarPath, file, {
          cacheControl: "3600", contentType: file.type, upsert: false
        });
        if (uploadError) throw uploadError;
      }
      const profile = { user_id: signedInUser.id, display_name: displayName, bio, interests, avatar_path: avatarPath, updated_at: new Date().toISOString() };
      const { error } = await client.from("echo_profiles").upsert(profile, { onConflict: "user_id" });
      if (error) {
        if (file && avatarPath) await client.storage.from("echo-avatars").remove([avatarPath]);
        throw error;
      }
      ownProfile = profile;
      profilesByUserId.set(signedInUser.id, profile);
      updateAuthButton(signedInUser);
      document.getElementById("profileName").textContent = displayName;
      document.getElementById("profileEmail").textContent = signedInUser.email || "Signed in with Google";
      document.getElementById("profileAvatar").textContent = displayName.slice(0, 1).toUpperCase();
      showProfilePhoto(profile);
      bioDisplay.textContent = bio || "Add a short bio to tell people what you collect.";
      interestsDisplay.textContent = interests ? `Interests · ${interests}` : "";
      document.querySelectorAll(".card-author[data-profile-user-id='" + CSS.escape(signedInUser.id) + "']").forEach(author => {
        const icon = author.querySelector(".tiny-avatar");
        author.lastChild.textContent = " " + displayName;
        if (profile.avatar_path && icon) {
          const { data: avatar } = client.storage.from("echo-avatars").getPublicUrl(profile.avatar_path);
          icon.replaceChildren();
          const photo = document.createElement("img");
          photo.src = avatar.publicUrl;
          photo.alt = "";
          photo.style.cssText = "width:100%;height:100%;border-radius:50%;object-fit:cover";
          icon.append(photo);
        }
      });
      profileEditBackdrop.classList.remove("open");
      toast("Your profile was saved");
    } catch (error) {
      console.error("Echo Chamber profile save failed.", error);
      toast("Your profile could not be saved. Check the Supabase migration and avatar storage.");
    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "Save profile";
    }
  });

  function updateAuthButton(user) {
    signedInUser = user;
    authButton.textContent = user ? "Sign out" : "Sign in with Google";
    authButton.title = user ? "Signed in as " + (user.user_metadata?.full_name || user.email || "creator") : "Create an account or sign in with Google";
    const avatar = document.querySelector(".avatar");
    if (avatar) {
      avatar.replaceChildren(document.createTextNode(user ? (user.user_metadata?.full_name || user.email || "C").slice(0, 1).toUpperCase() : "Y"));
      if (user && ownProfile?.avatar_path) {
        const { data } = client.storage.from("echo-avatars").getPublicUrl(ownProfile.avatar_path);
        const photo = document.createElement("img");
        photo.src = data.publicUrl;
        photo.alt = "";
        photo.style.cssText = "width:100%;height:100%;border-radius:50%;object-fit:cover";
        avatar.replaceChildren(photo);
      }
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

  async function openProfile(targetUserId, fallbackName) {
    const isOwner = !targetUserId || targetUserId === signedInUser?.id;
    if (!targetUserId && !signedInUser) {
      toast("Sign in with Google to see your profile.");
      return;
    }
    const userId = targetUserId || signedInUser.id;
    profileBackdrop.classList.add("open");
    document.getElementById("profileName").textContent = "Creator profile";
    document.getElementById("profileEmail").textContent = isOwner ? (signedInUser.email || "Your private account") : "Public creator profile";
    document.getElementById("profileCount").textContent = "…";
    profileGallery.replaceChildren();
    profileGallery.textContent = "Loading pictures…";
    try {
      const profile = await fetchProfile(userId);
      const accountName = isOwner
        ? signedInUser.user_metadata?.full_name || signedInUser.user_metadata?.name || "Your profile"
        : fallbackName || "Echo Chamber creator";
      const displayName = profile?.display_name || accountName;
      ownProfile = isOwner ? (profile || ownProfile) : ownProfile;
      document.getElementById("profileName").textContent = displayName;
      document.getElementById("profileEmail").textContent = isOwner ? (signedInUser.email || "Your private account") : "Public creator profile";
      showProfilePhoto(profile || { display_name: displayName });
      document.querySelector(".profile-note").textContent = isOwner
        ? "Your sign-in email is private. Your display name, profile picture, bio, interests, posts, and comments are public."
        : "This creator’s display name, profile picture, bio, interests, and shared pictures are public.";
      document.querySelector(".profile-modal h3").textContent = isOwner ? "Your pictures" : "Shared pictures";
      bioDisplay.textContent = profile?.bio || (isOwner ? "Add a short bio to tell people what you collect." : "This creator has not added a bio yet.");
      interestsDisplay.textContent = profile?.interests ? `Interests · ${profile.interests}` : "";
      window.echoEditProfileButton.style.display = isOwner ? "inline-flex" : "none";
      document.getElementById("profileSignOut").style.display = isOwner ? "inline-block" : "none";
    } catch (error) {
      console.error("Echo Chamber creator profile could not load.", error);
      profileGallery.textContent = "Profile details could not load. Run the picture interactions SQL migration in Supabase.";
      document.getElementById("profileCount").textContent = "0";
      return;
    }

    const { data, error, count } = await client.from("echo_images")
      .select("id,title,section_id,object_path,created_at", { count: "exact" })
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(60);
    if (error) {
      profileGallery.textContent = "Pictures could not load right now.";
      document.getElementById("profileCount").textContent = "0";
      console.error("Echo Chamber profile pictures could not load.", error);
      return;
    }
    const pictures = data || [];
    document.getElementById("profileCount").textContent = String(count ?? pictures.length);
    profileGallery.replaceChildren();
    if (!pictures.length) {
      profileGallery.textContent = isOwner ? "You have not added any pictures yet. Open a section and add your first one." : "No pictures shared yet.";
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
    addImageCard(row, publicFile.publicUrl, ownProfile?.display_name || signedInUser.user_metadata?.full_name || signedInUser.user_metadata?.name || "you", uploadSection?.name, ownProfile);
    if (uploadSection) window.echoOpenSection(uploadSection);
    submitButton.disabled = false;
    submitButton.textContent = "Add picture";
    modal.classList.remove("open");
    form.reset();
    toast("Picture added to the shared board");
  }, true);
})();
