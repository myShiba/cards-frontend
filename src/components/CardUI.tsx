import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { io } from "socket.io-client";
import { apiFetch } from "../utils/api";
import { buildPath } from "../utils/buildPath";
import { getSession, getSessionName } from "../utils/session";
import CardList, { type CardData } from "./CardList";
import DogBrowser from "./DogBrowser";
import InquiryCenter from "./InquiryCenter";
import PurchaseRequestCenter from "./PurchaseRequestCenter";

type Feedback = { text: string; isError: boolean } | null;

type CardsResult = { cards: CardData[]; feedback: string };

// Asks the API for a user's cards, optionally filtered by a search term.
// Returns the cards plus a message for the page; it never throws.
async function fetchCards(cardsRoute: string, term = ""): Promise<CardsResult> {
  try {
    const query = term.trim() ? `?search=${encodeURIComponent(term.trim())}` : "";
    const res = await apiFetch<CardData[]>(`${cardsRoute}${query}`);

    return res.ok
      ? { cards: res.data, feedback: `${res.data.length} dog(s) found` }
      : { cards: [], feedback: "API Error: " + res.error };
  } catch (error: unknown) {
    return { cards: [], feedback: (error as Error).toString() };
  }
}

function CardUI() {
  // RequireLogin in App.tsx guarantees there is a session on this page.
  // Read it once: if the API rejects the token, the session is cleared while
  // the page is still on screen, and later renders must not depend on it.
  const [session] = useState(() => getSession()!);
  const canManageListings = session.role === "shelter";
  const [activeView, setActiveView] = useState<
    "browse" | "saved" | "manage" | "inquiries" | "purchase-requests"
  >(
    canManageListings ? "manage" : "browse",
  );
  const [selectedInquiryId, setSelectedInquiryId] = useState<string | null>(null);
  const [selectedPurchaseRequestId, setSelectedPurchaseRequestId] = useState<string | null>(null);
  const [purchaseRequestsVersion, setPurchaseRequestsVersion] = useState(0);
  const [purchaseRequestNotice, setPurchaseRequestNotice] = useState("");
  const cardsRoute = `api/users/${session.id}/dogs`;

  const [cards, setCards] = useState<CardData[]>([]);
  const [search, setSearch] = useState("");
  const [searchFeedback, setSearchFeedback] = useState("");
  // True while cards are loading, starting with the first load below
  const [isSearching, setIsSearching] = useState(true);

  // Add/Edit form state
  const [name, setName] = useState("");
  const [breed, setBreed] = useState("");
  const [age, setAge] = useState("");
  const [price, setPrice] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [gender, setGender] = useState("");
  const [intakeDate, setIntakeDate] = useState("");
  const [size, setSize] = useState("");
  const [editingCard, setEditingCard] = useState<CardData | null>(null);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [formFeedback, setFormFeedback] = useState<Feedback>(null);

  useEffect(() => {
    const socket = io(buildPath(""), { auth: { token: session.token } });
    const onPurchaseRequestCreated = (payload: { dogName?: string }) => {
      setPurchaseRequestsVersion((version) => version + 1);
      if (canManageListings) {
        setPurchaseRequestNotice(`New purchase request received for ${payload.dogName ?? "a dog"}.`);
      }
    };
    const onPurchaseRequestUpdated = (payload: { dogName?: string; status?: string }) => {
      setPurchaseRequestsVersion((version) => version + 1);
      if (canManageListings && payload.status === "pending") {
        setPurchaseRequestNotice(
          `A purchase request for ${payload.dogName ?? "a dog"} is waiting for your decision.`,
        );
      } else if (!canManageListings && payload.status) {
        setPurchaseRequestNotice(
          `Your request for ${payload.dogName ?? "a dog"} was ${payload.status}.`,
        );
      }
    };

    socket.on("purchase-request:created", onPurchaseRequestCreated);
    socket.on("purchase-request:updated", onPurchaseRequestUpdated);
    return () => {
      socket.off("purchase-request:created", onPurchaseRequestCreated);
      socket.off("purchase-request:updated", onPurchaseRequestUpdated);
      socket.disconnect();
    };
  }, [canManageListings, session.token]);

  // Puts a fetchCards() result on the page
  function showCards(result: CardsResult): void {
    setCards(result.cards);
    setSearchFeedback(result.feedback);
    setIsSearching(false);
  }

  // Show the user's whole collection when the page first opens. The effect
  // only starts the request; the page updates when the answer arrives.
  useEffect(() => {
    if (!canManageListings) return;
    fetchCards(cardsRoute).then((result) => {
      setCards(result.cards);
      setSearchFeedback(result.feedback);
      setIsSearching(false);
    });
  }, [cardsRoute, canManageListings]);

  function resetForm(): void {
    setEditingCard(null);
    setName("");
    setBreed("");
    setAge("");
    setPrice("");
    setLocation("");
    setDescription("");
    setGender("");
    setIntakeDate("");
    setSize("");
    setPhotoFiles([]);
    if (photoInputRef.current) photoInputRef.current.value = "";
  }

  function startEditing(card: CardData): void {
    setEditingCard(card);
    setName(card.name ?? "");
    setBreed(card.breed ?? "");
    setAge(card.age?.toString() ?? "");
    setPrice(card.price?.toString() ?? "");
    setLocation(card.location ?? "");
    setDescription(card.description ?? "");
    setGender(card.gender ?? "");
    setIntakeDate(card.intakeDate?.split("T")[0] ?? "");
    setSize(card.size ?? "");
    setPhotoFiles([]);
    if (photoInputRef.current) photoInputRef.current.value = "";
    setFormFeedback(null);
  }

  async function handleSearch(e: FormEvent): Promise<void> {
    e.preventDefault();
    setIsSearching(true);
    showCards(await fetchCards(cardsRoute, search));
  }

  // Adds a new card, or saves changes to the card being edited
  async function handleSave(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!canManageListings) {
      setFormFeedback({ text: "Only shelter accounts can manage dog listings.", isError: true });
      return;
    }
    if ((editingCard?.photos?.length ?? 0) + photoFiles.length > 5) {
      setFormFeedback({ text: "A dog can have at most 5 photos.", isError: true });
      return;
    }
    if (photoFiles.some((file) => file.size > 5 * 1024 * 1024)) {
      setFormFeedback({ text: "Each photo must be no larger than 5 MB.", isError: true });
      return;
    }

    setIsSaving(true);
    setFormFeedback(null);

    // Field names match the Dog model in the backend (models/Dog.js)
    const fields: Record<string, string | number> = {
      name,
      breed,
      price: price ? parseFloat(price) : 0,
      location,
      description,
    };
    if (age) fields.age = parseFloat(age);
    if (gender) fields.gender = gender;
    if (intakeDate) fields.intakeDate = intakeDate;
    if (size) fields.size = size;

    try {
      const res = editingCard
        ? await apiFetch<CardData>(`api/dogs/${editingCard._id}`, { method: "PATCH", body: fields })
        : await apiFetch<CardData>(cardsRoute, { method: "POST", body: fields });

      if (!res.ok) {
        setFormFeedback({ text: "API Error: " + res.error, isError: true });
        return;
      }

      let savedDog = res.data;
      let photoUploadError = "";
      if (photoFiles.length > 0) {
        const formData = new FormData();
        photoFiles.forEach((file) => formData.append("photos", file));
        try {
          const photoRes = await apiFetch<CardData>(`api/dogs/${res.data._id}/photos`, {
            method: "POST",
            body: formData,
          });
          if (photoRes.ok) savedDog = photoRes.data;
          else photoUploadError = photoRes.error ?? "Photo upload failed.";
        } catch (error: unknown) {
          photoUploadError = error instanceof Error ? error.message : String(error);
        }
      }

      if (editingCard) {
        // Swap the old version of the card for the updated one
        setCards((current) => current.map((c) => (c._id === savedDog._id ? savedDog : c)));
        setFormFeedback({
          text: photoUploadError
            ? `Listing updated, but photos could not be uploaded: ${photoUploadError}`
            : "Dog listing updated successfully!",
          isError: Boolean(photoUploadError),
        });
      } else {
        setCards((current) => [...current, savedDog]);
        setFormFeedback({
          text: photoUploadError
            ? `Listing created, but photos could not be uploaded: ${photoUploadError}`
            : "Dog has been added to the shelter listings",
          isError: Boolean(photoUploadError),
        });
      }
      resetForm();
    } catch (error: unknown) {
      setFormFeedback({ text: (error as Error).toString(), isError: true });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRemovePhoto(filename: string): Promise<void> {
    if (!editingCard?._id) return;
    try {
      const res = await apiFetch<CardData>(
        `api/dogs/${editingCard._id}/photos/${encodeURIComponent(filename)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        setFormFeedback({ text: "API Error: " + res.error, isError: true });
        return;
      }
      setEditingCard(res.data);
      setCards((current) => current.map((card) => card._id === res.data._id ? res.data : card));
    } catch (error: unknown) {
      setFormFeedback({
        text: error instanceof Error ? error.message : String(error),
        isError: true,
      });
    }
  }

  async function handleDelete(id: string): Promise<void> {
    if (!window.confirm("Are you sure you want to remove this dog listing?")) return;

    try {
      const res = await apiFetch<null>(`api/dogs/${id}`, { method: "DELETE" });

      if (!res.ok) {
        setFormFeedback({ text: "API Error: " + res.error, isError: true });
        return;
      }

      setCards((current) => current.filter((c) => c._id !== id));
      if (editingCard?._id === id) resetForm();
      setFormFeedback({ text: "Dog listing removed successfully", isError: false });
    } catch (error: unknown) {
      setFormFeedback({ text: (error as Error).toString(), isError: true });
    }
  }

  return (
    <main id="cardUIDiv" className="w-100">
      <div className="card shadow-sm border-0 rounded-4 p-4 p-md-5 bg-white mb-4">
        <div className="d-flex align-items-center gap-3 mb-4 border-bottom pb-3">
          <div className="bg-primary-subtle text-primary rounded-circle d-flex align-items-center justify-content-center" style={{ width: "52px", height: "52px" }}>
            <i className="bi bi-heart-fill fs-3" aria-hidden="true"></i>
          </div>
          <div className="ms-2">
            <h1 className="h3 fw-bold text-body-emphasis mb-1">Welcome {getSessionName(session)}</h1>
            <p className="text-secondary small mb-0">
              {activeView === "manage"
                ? "Manage your adoption listings."
                : activeView === "inquiries"
                  ? "Talk with adopters and shelters about available dogs."
                  : activeView === "purchase-requests"
                    ? "Review and manage dog purchase requests."
                  : "Find and save dogs from shelters."}
            </p>
          </div>
        </div>

        <div className="nav nav-pills nav-fill bg-light-subtle rounded-3 p-1 mb-4 border" aria-label="Dog views">
          <button
            type="button"
            className={`nav-link fw-semibold rounded-2 ${activeView === "browse" ? "active" : ""}`}
            aria-pressed={activeView === "browse"}
            onClick={() => setActiveView("browse")}
          >
            Browse Dogs
          </button>
          <button
            type="button"
            className={`nav-link fw-semibold rounded-2 ${activeView === "saved" ? "active" : ""}`}
            aria-pressed={activeView === "saved"}
            onClick={() => setActiveView("saved")}
          >
            Saved Dogs
          </button>
          <button
            type="button"
            className={`nav-link fw-semibold rounded-2 ${activeView === "inquiries" ? "active" : ""}`}
            aria-pressed={activeView === "inquiries"}
            onClick={() => setActiveView("inquiries")}
          >
            {canManageListings ? "Adoption Inquiries" : "My Inquiries"}
          </button>
          <button
            type="button"
            className={`nav-link fw-semibold rounded-2 ${activeView === "purchase-requests" ? "active" : ""}`}
            aria-pressed={activeView === "purchase-requests"}
            onClick={() => {
              setPurchaseRequestNotice("");
              setActiveView("purchase-requests");
            }}
          >
            {canManageListings ? "Purchase Requests" : "My Requests"}
          </button>
          {canManageListings && (
            <button
              type="button"
              className={`nav-link fw-semibold rounded-2 ${activeView === "manage" ? "active" : ""}`}
              aria-pressed={activeView === "manage"}
              onClick={() => setActiveView("manage")}
            >
              My Listings
            </button>
          )}
        </div>

        {purchaseRequestNotice && (
          <div className="alert alert-info d-flex flex-wrap justify-content-between align-items-center gap-2" role="status">
            <span>{purchaseRequestNotice}</span>
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={() => {
                setPurchaseRequestNotice("");
                setActiveView("purchase-requests");
              }}
            >
              Review requests
            </button>
          </div>
        )}

        {activeView === "browse" || activeView === "saved" ? (
          <DogBrowser
            favoritesOnly={activeView === "saved"}
            onInquiryCreated={(inquiryId) => {
              setSelectedInquiryId(inquiryId);
              setActiveView("inquiries");
            }}
            onPurchaseRequestCreated={(requestId) => {
              setSelectedPurchaseRequestId(requestId);
              setActiveView("purchase-requests");
            }}
          />
        ) : activeView === "inquiries" ? (
          <InquiryCenter initialInquiryId={selectedInquiryId} />
        ) : activeView === "purchase-requests" ? (
          <PurchaseRequestCenter
            initialRequestId={selectedPurchaseRequestId}
            refreshVersion={purchaseRequestsVersion}
          />
        ) : (
        <div className="row g-4">
          {/* Search and results */}
          <div className="col-12 col-lg-6">
            <div className="card h-100 border-0 bg-light-subtle shadow-sm rounded-3 p-4">
              <h2 className="h5 fw-bold text-body-emphasis mb-3 d-flex align-items-center gap-2">
                <i className="bi bi-search text-primary" aria-hidden="true"></i>
                My Listings
              </h2>
              <form onSubmit={handleSearch}>
                <div className="mb-3">
                  <label htmlFor="searchText" className="form-label fw-semibold">Search Keyword</label>
                  <div className="input-group">
                    <span className="input-group-text bg-white"><i className="bi bi-search text-secondary" aria-hidden="true"></i></span>
                    <input
                      type="text"
                      className="form-control"
                      id="searchText"
                      placeholder="Search name, breed, location, age, or price"
                      value={search}
                      onChange={(e: ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
                    />
                    <button type="submit" id="searchCardButton" className="btn btn-primary px-3 fw-semibold d-flex align-items-center gap-2" disabled={isSearching}>
                      {isSearching
                        ? <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                        : <i className="bi bi-search" aria-hidden="true"></i>}
                      <span>Search Dogs</span>
                    </button>
                  </div>
                </div>
              </form>
              <div className="mt-3">
                <span
                  id="cardSearchResult"
                  className={searchFeedback ? "badge bg-primary-subtle text-primary-emphasis fw-semibold p-2 d-inline-block mb-3 fs-6" : "d-none"}
                  role={searchFeedback ? "status" : undefined}
                  aria-live="polite"
                >
                  {searchFeedback}
                </span>
                <CardList
                  cards={cards}
                  onDelete={canManageListings ? handleDelete : undefined}
                  onEdit={canManageListings ? startEditing : undefined}
                />
              </div>
            </div>
          </div>

          {/* Shelter listing management */}
          {canManageListings && (
            <div className="col-12 col-lg-6">
            <div className="card h-100 border-0 bg-light-subtle shadow-sm rounded-3 p-4">
              <h2 className="h5 fw-bold text-body-emphasis mb-3 d-flex align-items-center gap-2">
                <i className={editingCard ? "bi bi-pencil-square text-warning" : "bi bi-plus-circle-fill text-success"} aria-hidden="true"></i>
                {editingCard ? "Edit Dog Listing" : "Add a Shelter Dog"}
              </h2>
              <form onSubmit={handleSave}>
                <div className="row g-3 mb-3">
                  <div className="col-12 col-sm-6">
                    <label htmlFor="cardText" className="form-label fw-semibold">Dog Name</label>
                    <input type="text" className="form-control" id="cardText" placeholder="Dog Name" value={name} onChange={(e) => setName(e.target.value)} required />
                  </div>
                  <div className="col-12 col-sm-6">
                    <label htmlFor="breed" className="form-label fw-semibold">Breed</label>
                    <input type="text" className="form-control" id="breed" placeholder="Breed" value={breed} onChange={(e) => setBreed(e.target.value)} />
                  </div>
                  <div className="col-12 col-sm-6">
                    <label htmlFor="age" className="form-label fw-semibold">Age (years)</label>
                    <input type="number" min="0" step="1" className="form-control" id="age" placeholder="0" value={age} onChange={(e) => setAge(e.target.value)} />
                  </div>
                  <div className="col-12 col-sm-6">
                    <label htmlFor="price" className="form-label fw-semibold">Adoption Fee ($)</label>
                    <input type="number" min="0" step="0.01" className="form-control" id="price" placeholder="0.00" value={price} onChange={(e) => setPrice(e.target.value)} />
                  </div>
                  <div className="col-12">
                    <label htmlFor="location" className="form-label fw-semibold">Location</label>
                    <input type="text" className="form-control" id="location" placeholder="Location" value={location} onChange={(e) => setLocation(e.target.value)} />
                  </div>
                  <div className="col-12">
                    <label htmlFor="description" className="form-label fw-semibold">Description</label>
                    <textarea className="form-control" id="description" rows={3} placeholder="Tell adopters about this dog" value={description} onChange={(e) => setDescription(e.target.value)} />
                  </div>
                  <div className="col-12 col-sm-6">
                    <label htmlFor="gender" className="form-label fw-semibold">Gender</label>
                    <select className="form-select" id="gender" value={gender} onChange={(e) => setGender(e.target.value)}>
                      <option value="">Select gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="unknown">Unknown</option>
                    </select>
                  </div>
                  <div className="col-12 col-sm-6">
                    <label htmlFor="intakeDate" className="form-label fw-semibold">Intake Date</label>
                    <input type="date" className="form-control" id="intakeDate" value={intakeDate} onChange={(e) => setIntakeDate(e.target.value)} />
                  </div>
                  <div className="col-12">
                    <label htmlFor="size" className="form-label fw-semibold">Size</label>
                    <select className="form-select" id="size" value={size} onChange={(e) => setSize(e.target.value)}>
                      <option value="">Select size</option>
                      <option value="small">Small</option>
                      <option value="medium">Medium</option>
                      <option value="large">Large</option>
                      <option value="extra-large">Extra large</option>
                    </select>
                  </div>
                  {editingCard?.photos?.length ? (
                    <div className="col-12">
                      <p className="form-label fw-semibold mb-2">Current photos</p>
                      <div className="d-flex flex-wrap gap-2">
                        {editingCard.photos.map((photo) => (
                          <div key={photo} className="position-relative">
                            <img
                              src={buildPath(`/uploads/${photo}`)}
                              alt="Current dog listing"
                              width="96"
                              height="72"
                              className="rounded object-fit-cover"
                            />
                            <button
                              type="button"
                              className="btn btn-danger btn-sm position-absolute top-0 end-0"
                              aria-label="Remove photo"
                              onClick={() => handleRemovePhoto(photo)}
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}
                  <div className="col-12">
                    <label htmlFor="dogPhotos" className="form-label fw-semibold">
                      {editingCard ? "Add photos" : "Dog photos"}
                    </label>
                    <input
                      ref={photoInputRef}
                      type="file"
                      className="form-control"
                      id="dogPhotos"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={(event) => setPhotoFiles(Array.from(event.target.files ?? []))}
                    />
                    <div className="form-text">Up to 5 JPEG, PNG, or WebP images, 5 MB each.</div>
                  </div>
                </div>
                <button type="submit" id="addCardButton" className="btn btn-primary px-4 py-2 fw-semibold d-flex align-items-center justify-content-center gap-2 w-100" disabled={isSaving}>
                  {isSaving
                    ? <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                    : <i className="bi bi-save" aria-hidden="true"></i>}
                  <span>{editingCard ? "Update Listing" : "Add Dog"}</span>
                </button>
                {editingCard && (
                  <button type="button" id="cancelEditButton" className="btn btn-link w-100 mt-2 text-secondary" onClick={resetForm}>Cancel Edit</button>
                )}
              </form>
              <div className="mt-3">
                <span
                  id="cardAddResult"
                  className={formFeedback
                    ? `badge ${formFeedback.isError ? "bg-danger-subtle text-danger-emphasis" : "bg-success-subtle text-success-emphasis"} fw-semibold p-2 d-inline-block fs-6`
                    : "d-none"}
                  role={formFeedback ? "status" : undefined}
                  aria-live="polite"
                >
                  {formFeedback?.text}
                </span>
              </div>
            </div>
            </div>
          )}
        </div>
        )}
      </div>
    </main>
  );
}

export default CardUI;
