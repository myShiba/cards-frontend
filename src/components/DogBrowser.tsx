import { useEffect, useState, type FormEvent } from "react";
import { apiFetch } from "../utils/api";
import { getSession } from "../utils/session";
import CardList, { type CardData } from "./CardList";

const PAGE_SIZE = 12;

interface Filters {
  search: string;
  breed: string;
  location: string;
  size: string;
  minAge: string;
  maxAge: string;
}

interface CatalogResponse {
  dogs: CardData[];
  page: number;
  limit: number;
  total: number;
  pages: number;
}

const emptyFilters: Filters = {
  search: "",
  breed: "",
  location: "",
  size: "",
  minAge: "",
  maxAge: "",
};

interface DogBrowserProps {
  favoritesOnly?: boolean;
  onInquiryCreated: (inquiryId: string) => void;
  onPurchaseRequestCreated: (requestId: string) => void;
}

function DogBrowser({
  favoritesOnly = false,
  onInquiryCreated,
  onPurchaseRequestCreated,
}: DogBrowserProps) {
  const [draftFilters, setDraftFilters] = useState(emptyFilters);
  const [filters, setFilters] = useState(emptyFilters);
  const [dogs, setDogs] = useState<CardData[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingFavoriteIds, setUpdatingFavoriteIds] = useState<string[]>([]);
  const [dogToContact, setDogToContact] = useState<CardData | null>(null);
  const [inquiryMessage, setInquiryMessage] = useState("");
  const [inquiryError, setInquiryError] = useState("");
  const [isSubmittingInquiry, setIsSubmittingInquiry] = useState(false);
  const [dogToRequest, setDogToRequest] = useState<CardData | null>(null);
  const [purchaseRequestError, setPurchaseRequestError] = useState("");
  const [isSubmittingPurchaseRequest, setIsSubmittingPurchaseRequest] = useState(false);
  const canContactShelter = getSession()?.role === "user";

  useEffect(() => {
    let isCurrentRequest = true;
    const params = new URLSearchParams({
      page: String(page),
      limit: String(PAGE_SIZE),
    });
    if (favoritesOnly) params.set("favoritesOnly", "true");
    for (const [key, value] of Object.entries(filters)) {
      if (value.trim()) params.set(key, value.trim());
    }

    apiFetch<CatalogResponse>(`api/dogs?${params}`)
      .then((response) => {
        if (!isCurrentRequest) return;
        if (!response.ok) {
          setDogs([]);
          setTotal(0);
          setPages(0);
          setError(response.error ?? "Could not load dog listings.");
          return;
        }
        setDogs(response.data.dogs);
        setTotal(response.data.total);
        setPages(response.data.pages);
      })
      .catch((requestError: unknown) => {
        if (!isCurrentRequest) return;
        setDogs([]);
        setTotal(0);
        setPages(0);
        setError(
          requestError instanceof Error
            ? requestError.message
            : String(requestError),
        );
      })
      .finally(() => {
        if (isCurrentRequest) setIsLoading(false);
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [favoritesOnly, filters, page]);

  function applyFilters(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setIsLoading(true);
    setError("");
    setPage(1);
    setFilters({ ...draftFilters });
  }

  function changePage(nextPage: number): void {
    setIsLoading(true);
    setError("");
    setPage(nextPage);
  }

  async function toggleFavorite(dog: CardData): Promise<void> {
    const id = dog._id;
    if (!id || updatingFavoriteIds.includes(id)) return;
    const isRemoving = Boolean(dog.isFavorite);
    setUpdatingFavoriteIds((current) => [...current, id]);
    setError("");

    try {
      const response = await apiFetch<null>(`api/favorites/${id}`, {
        method: isRemoving ? "DELETE" : "PUT",
      });
      if (!response.ok) {
        setError(response.error ?? "Could not update saved dogs.");
        return;
      }

      if (favoritesOnly && isRemoving) {
        setDogs((current) => current.filter((item) => item._id !== id));
        setTotal((current) => Math.max(0, current - 1));
        if (dogs.length === 1 && page > 1) setPage((current) => current - 1);
      } else {
        setDogs((current) =>
          current.map((item) =>
            item._id === id ? { ...item, isFavorite: !isRemoving } : item,
          ),
        );
      }
    } catch (requestError: unknown) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : String(requestError),
      );
    } finally {
      setUpdatingFavoriteIds((current) => current.filter((favoriteId) => favoriteId !== id));
    }
  }

  const changeFilter = (key: keyof Filters, value: string) => {
    setDraftFilters((current) => ({ ...current, [key]: value }));
  };

  async function submitInquiry(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const message = inquiryMessage.trim();
    if (!dogToContact?._id || !message || message.length > 2000) {
      setInquiryError("Enter a message of 1 to 2000 characters.");
      return;
    }

    setIsSubmittingInquiry(true);
    setInquiryError("");
    try {
      const response = await apiFetch<{ inquiryId: string }>(
        `api/dogs/${dogToContact._id}/inquiries`,
        { method: "POST", body: { message } },
      );
      if (!response.ok) {
        setInquiryError(response.error ?? "Could not send your inquiry.");
        return;
      }
      setDogToContact(null);
      setInquiryMessage("");
      onInquiryCreated(response.data.inquiryId);
    } catch (requestError: unknown) {
      setInquiryError(
        requestError instanceof Error
          ? requestError.message
          : String(requestError),
      );
    } finally {
      setIsSubmittingInquiry(false);
    }
  }

  async function submitPurchaseRequest(): Promise<void> {
    if (!dogToRequest?._id) return;
    setIsSubmittingPurchaseRequest(true);
    setPurchaseRequestError("");
    try {
      const response = await apiFetch<{ requestId: string }>(
        `api/dogs/${dogToRequest._id}/purchase-requests`,
        { method: "POST", body: {} },
      );
      if (!response.ok) {
        setPurchaseRequestError(response.error ?? "Could not send your purchase request.");
        return;
      }
      setDogToRequest(null);
      onPurchaseRequestCreated(response.data.requestId);
    } catch (requestError: unknown) {
      setPurchaseRequestError(
        requestError instanceof Error ? requestError.message : String(requestError),
      );
    } finally {
      setIsSubmittingPurchaseRequest(false);
    }
  }

  return (
    <>
    <section aria-labelledby="dogBrowserTitle">
      <h2 id="dogBrowserTitle" className="h4 fw-bold mb-3">
        {favoritesOnly ? "Saved Dogs" : "Browse Available Dogs"}
      </h2>
      <form className="card card-body bg-light-subtle mb-3" onSubmit={applyFilters}>
        <div className="row g-2">
          <div className="col-12 col-md-6">
            <label htmlFor="catalogSearch" className="form-label">Search</label>
            <input
              id="catalogSearch"
              className="form-control"
              value={draftFilters.search}
              onChange={(event) => changeFilter("search", event.target.value)}
              placeholder="Name, breed, or description"
            />
          </div>
          <div className="col-12 col-md-6">
            <label htmlFor="catalogLocation" className="form-label">Location</label>
            <input
              id="catalogLocation"
              className="form-control"
              value={draftFilters.location}
              onChange={(event) => changeFilter("location", event.target.value)}
              placeholder="City or region"
            />
          </div>
          <div className="col-12 col-sm-6 col-lg-3">
            <label htmlFor="catalogBreed" className="form-label">Breed</label>
            <input
              id="catalogBreed"
              className="form-control"
              value={draftFilters.breed}
              onChange={(event) => changeFilter("breed", event.target.value)}
            />
          </div>
          <div className="col-12 col-sm-6 col-lg-3">
            <label htmlFor="catalogSize" className="form-label">Size</label>
            <select
              id="catalogSize"
              className="form-select"
              value={draftFilters.size}
              onChange={(event) => changeFilter("size", event.target.value)}
            >
              <option value="">Any size</option>
              <option value="small">Small</option>
              <option value="medium">Medium</option>
              <option value="large">Large</option>
              <option value="extra-large">Extra large</option>
            </select>
          </div>
          <div className="col-6 col-lg-2">
            <label htmlFor="catalogMinAge" className="form-label">Min age</label>
            <input
              id="catalogMinAge"
              className="form-control"
              type="number"
              min="0"
              step="1"
              value={draftFilters.minAge}
              onChange={(event) => changeFilter("minAge", event.target.value)}
            />
          </div>
          <div className="col-6 col-lg-2">
            <label htmlFor="catalogMaxAge" className="form-label">Max age</label>
            <input
              id="catalogMaxAge"
              className="form-control"
              type="number"
              min="0"
              step="1"
              value={draftFilters.maxAge}
              onChange={(event) => changeFilter("maxAge", event.target.value)}
            />
          </div>
          <div className="col-12 d-flex gap-2">
            <button type="submit" className="btn btn-primary" disabled={isLoading}>
              Apply filters
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => {
                setDraftFilters(emptyFilters);
                setIsLoading(true);
                setError("");
                setPage(1);
                setFilters(emptyFilters);
              }}
            >
              Clear filters
            </button>
          </div>
        </div>
      </form>

      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <p className="text-secondary" role="status" aria-live="polite">
        {isLoading ? "Loading dogs..." : `${total} dog(s) found`}
      </p>
      {isLoading ? (
        <div className="text-center p-4" role="status">
          <span className="spinner-border" aria-hidden="true"></span>
          <span className="visually-hidden">Loading dogs</span>
        </div>
      ) : dogs.length > 0 ? (
        <CardList
          cards={dogs}
          onToggleFavorite={toggleFavorite}
          onContactShelter={canContactShelter ? setDogToContact : undefined}
          onRequestPurchase={canContactShelter ? setDogToRequest : undefined}
          updatingFavoriteIds={updatingFavoriteIds}
          serverPagination={{ page, limit: PAGE_SIZE, total, pages, onPageChange: changePage }}
        />
      ) : (
        !error && (
          <p className="text-secondary">
            {favoritesOnly ? "You haven't saved any dogs yet." : "No available dogs match those filters."}
          </p>
        )
      )}
    </section>
    {dogToContact && (
      <div className="modal d-block" role="dialog" aria-modal="true" aria-labelledby="inquiryModalTitle">
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <form onSubmit={submitInquiry}>
              <div className="modal-header">
                <h2 className="modal-title fs-5" id="inquiryModalTitle">
                  Ask about {dogToContact.name ?? "this dog"}
                </h2>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  onClick={() => {
                    setDogToContact(null);
                    setInquiryError("");
                  }}
                  disabled={isSubmittingInquiry}
                />
              </div>
              <div className="modal-body">
                <label htmlFor="inquiryMessage" className="form-label">Your message</label>
                <textarea
                  id="inquiryMessage"
                  className="form-control"
                  rows={5}
                  maxLength={2000}
                  value={inquiryMessage}
                  onChange={(event) => setInquiryMessage(event.target.value)}
                  required
                />
                <div className="form-text">{inquiryMessage.length}/2000 characters</div>
                {inquiryError && <p className="text-danger mt-2 mb-0" role="alert">{inquiryError}</p>}
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setDogToContact(null)}
                  disabled={isSubmittingInquiry}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={isSubmittingInquiry}>
                  {isSubmittingInquiry ? "Sending..." : "Send inquiry"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    )}
    {dogToRequest && (
      <div className="modal d-block" role="dialog" aria-modal="true" aria-labelledby="purchaseRequestTitle">
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="modal-title fs-5" id="purchaseRequestTitle">
                Request {dogToRequest.name ?? "this dog"}
              </h2>
              <button
                type="button"
                className="btn-close"
                aria-label="Close"
                onClick={() => {
                  setDogToRequest(null);
                  setPurchaseRequestError("");
                }}
                disabled={isSubmittingPurchaseRequest}
              />
            </div>
            <div className="modal-body">
              <p>
                Send a purchase request to {dogToRequest.shelterName || "the shelter"}?
                The shelter will review it and can accept or decline. No payment is taken here.
              </p>
              {dogToRequest.price !== undefined && (
                <p className="fw-semibold mb-0">Listed adoption fee: ${dogToRequest.price.toFixed(2)}</p>
              )}
              {purchaseRequestError && (
                <p className="text-danger mt-2 mb-0" role="alert">{purchaseRequestError}</p>
              )}
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-outline-secondary"
                onClick={() => setDogToRequest(null)}
                disabled={isSubmittingPurchaseRequest}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-success"
                onClick={() => void submitPurchaseRequest()}
                disabled={isSubmittingPurchaseRequest}
              >
                {isSubmittingPurchaseRequest ? "Sending..." : "Send purchase request"}
              </button>
            </div>
          </div>
        </div>
      </div>
    )}
    </>
  );
}

export default DogBrowser;
