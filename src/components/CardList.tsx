import { useEffect, useState } from "react";
import { buildPath } from "../utils/buildPath";

export interface CardData {
  _id?: string;
  // Field names match the Dog model in the backend (models/Dog.js)
  name?: string;
  breed?: string;
  age?: number;
  price?: number;
  location?: string;
  description?: string;
  gender?: string;
  intakeDate?: string;
  size?: string;
  userId?: string;
  shelterName?: string;
  status?: string;
  photos?: string[];
  isFavorite?: boolean;
}

interface ServerPagination {
  page: number;
  limit: number;
  total: number;
  pages: number;
  onPageChange: (page: number) => void;
}

interface CardListProps {
  cards: CardData[];
  initialItemsPerPage?: number;
  onDelete?: (id: string) => void;
  onEdit?: (card: CardData) => void;
  onContactShelter?: (card: CardData) => void;
  onRequestPurchase?: (card: CardData) => void;
  onToggleFavorite?: (card: CardData) => void;
  updatingFavoriteIds?: string[];
  serverPagination?: ServerPagination;
}

function CardList({
  cards,
  initialItemsPerPage = 4,
  onDelete,
  onEdit,
  onContactShelter,
  onRequestPurchase,
  onToggleFavorite,
  updatingFavoriteIds = [],
  serverPagination,
}: CardListProps) {
  const [selectedPhoto, setSelectedPhoto] = useState<{ src: string; alt: string } | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(initialItemsPerPage);
  const [prevCards, setPrevCards] = useState(cards);

  // Reset to page 1 during render if the cards reference changes
  if (cards !== prevCards) {
    setPrevCards(cards);
    setCurrentPage(1);
  }

  useEffect(() => {
    if (!selectedPhoto) return;

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedPhoto(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [selectedPhoto]);

  if (!cards || cards.length === 0) {
    return null;
  }

  const totalItems = serverPagination?.total ?? cards.length;
  const totalPages = serverPagination
    ? Math.max(1, serverPagination.pages)
    : Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const validCurrentPage = serverPagination
    ? serverPagination.page
    : Math.min(currentPage, totalPages);

  const startIndex = totalItems > 0
    ? (validCurrentPage - 1) * (serverPagination?.limit ?? itemsPerPage)
    : 0;
  const currentCards = serverPagination
    ? cards
    : cards.slice(startIndex, startIndex + itemsPerPage);
  const endIndex = Math.min(startIndex + currentCards.length, totalItems);

  const goToPage = (page: number) => {
    if (page >= 1 && page <= totalPages) {
      if (serverPagination) serverPagination.onPageChange(page);
      else setCurrentPage(page);
    }
  };

  return (
    <div id="cardListContainer" className="mt-4">
      {/* Header and Controls */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 pb-2 border-bottom">
        <span className="fw-semibold text-secondary small">
          Showing <strong>{totalItems > 0 ? startIndex + 1 : 0}–{endIndex}</strong> of <strong>{totalItems}</strong> dog(s)
        </span>

        {!serverPagination && (
          <div className="d-flex align-items-center gap-2">
            <label htmlFor="itemsPerPageSelect" className="form-label mb-0 small text-secondary fw-medium">
              Per page:
            </label>
            <select
              id="itemsPerPageSelect"
              className="form-select form-select-sm w-auto"
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
            >
              <option value={2}>2</option>
              <option value={4}>4</option>
              <option value={6}>6</option>
              <option value={8}>8</option>
              <option value={12}>12</option>
            </select>
          </div>
        )}
      </div>

      {/* Paginated Cards Grid */}
      <div className="row row-cols-1 row-cols-sm-2 g-3 mb-3">
        {currentCards.map((item, index) => {
          const title = item.name || "Unnamed Dog";
          const photos = item.photos ?? [];
          return (
            <div key={item._id || `${startIndex + index}`} className="col">
              <div className="card h-100 border shadow-sm rounded-3">
                {photos.length > 0 ? (
                  <div className="card-img-top">
                    <button
                      type="button"
                      className="d-block w-100 border-0 bg-transparent p-0"
                      aria-label={`View ${title} photo larger`}
                      onClick={() => setSelectedPhoto({
                        src: buildPath(`/uploads/${photos[0]}`),
                        alt: title,
                      })}
                    >
                      <img
                        src={buildPath(`/uploads/${photos[0]}`)}
                        className="w-100"
                        alt={title}
                        loading="lazy"
                        style={{ aspectRatio: "16 / 10", objectFit: "cover" }}
                      />
                    </button>
                    {photos.length > 1 && (
                      <div className="d-flex gap-1 p-1 overflow-auto">
                        {photos.slice(1).map((photo, photoIndex) => (
                          <button
                            key={photo}
                            type="button"
                            className="border-0 bg-transparent p-0 flex-shrink-0"
                            aria-label={`View ${title}, photo ${photoIndex + 2} larger`}
                            onClick={() => setSelectedPhoto({
                              src: buildPath(`/uploads/${photo}`),
                              alt: `${title}, photo ${photoIndex + 2}`,
                            })}
                          >
                            <img
                              src={buildPath(`/uploads/${photo}`)}
                              alt={`${title}, photo ${photoIndex + 2}`}
                              loading="lazy"
                              width="64"
                              height="48"
                              className="rounded object-fit-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : null}
                <div className="card-body p-3">
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <h3 className="h6 fw-bold text-body-emphasis mb-0 text-truncate">
                      <i className="bi bi-award-fill text-primary me-2" aria-hidden="true"></i>
                      {title}
                    </h3>
                    {onToggleFavorite && item._id && (
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm border-0 p-0 ms-1"
                        onClick={() => onToggleFavorite(item)}
                        disabled={updatingFavoriteIds.includes(item._id)}
                        aria-label={`${item.isFavorite ? "Remove" : "Save"} ${title} ${item.isFavorite ? "from" : "to"} saved dogs`}
                        aria-pressed={Boolean(item.isFavorite)}
                      >
                        <i
                          className={`bi ${item.isFavorite ? "bi-heart-fill" : "bi-heart"}`}
                          aria-hidden="true"
                        ></i>
                      </button>
                    )}
                    {onDelete && (
                      <button
                        className="btn btn-outline-danger btn-sm border-0 p-0"
                        onClick={() => onDelete(item._id!)}
                        aria-label="Delete Dog"
                      >
                        <i className="bi bi-trash3-fill" aria-hidden="true"></i>
                      </button>
                    )}
                    {onEdit && (
                      <button
                        className="btn btn-outline-primary btn-sm border-0 p-0 ms-1"
                        onClick={() => onEdit(item)}
                        aria-label={`Edit ${title}`}
                      >
                        <i className="bi bi-pencil-square" aria-hidden="true"></i>
                      </button>
                    )}
                  </div>

                  {item.breed && (
                    <span className="badge bg-primary-subtle text-primary border border-primary-subtle me-1 mb-2">
                      <i className="bi bi-heart-fill me-1" aria-hidden="true"></i>
                      {item.breed}
                    </span>
                  )}

                  {item.shelterName && (
                    <p className="small text-secondary mb-2">Shelter: <strong>{item.shelterName}</strong></p>
                  )}

                  <div className="small text-secondary mt-2">
                    {item.age !== undefined && item.age !== null && (
                      <div className="d-flex align-items-center mb-1">
                        <i className="bi bi-calendar-heart text-muted me-2" aria-hidden="true"></i>
                        <span>Age: <strong>{item.age} {item.age === 1 ? "year" : "years"}</strong></span>
                      </div>
                    )}

                    {item.location && (
                      <div className="d-flex align-items-center mb-1">
                        <i className="bi bi-geo-alt text-muted me-2" aria-hidden="true"></i>
                        <span>Location: <strong>{item.location}</strong></span>
                      </div>
                    )}

                    {item.gender && (
                      <div className="d-flex align-items-center mb-1">
                        <i className="bi bi-gender-ambiguous text-muted me-2" aria-hidden="true"></i>
                        <span>Gender: <strong>{item.gender.charAt(0).toUpperCase() + item.gender.slice(1)}</strong></span>
                      </div>
                    )}

                    {item.size && (
                      <div className="d-flex align-items-center mb-1">
                        <i className="bi bi-arrows-angle-expand text-muted me-2" aria-hidden="true"></i>
                        <span>Size: <strong>{item.size.charAt(0).toUpperCase() + item.size.slice(1)}</strong></span>
                      </div>
                    )}

                    {item.intakeDate && (
                      <div className="d-flex align-items-center mb-1">
                        <i className="bi bi-calendar-plus text-muted me-2" aria-hidden="true"></i>
                        <span>Intake date: <strong>{item.intakeDate.split("T")[0]}</strong></span>
                      </div>
                    )}

                    {item.price !== undefined && item.price !== null && (
                      <div className="d-flex align-items-center text-success fw-semibold mt-1">
                        <i className="bi bi-tag-fill me-2" aria-hidden="true"></i>
                        <span>Fee: ${typeof item.price === "number" ? item.price.toFixed(2) : item.price}</span>
                      </div>
                    )}

                    {item.status && item.status !== "available" && (
                      <span className="badge bg-secondary-subtle text-secondary-emphasis mt-1">
                        {item.status}
                      </span>
                    )}

                    {item.description && (
                      <p className="mt-2 mb-0 text-body-secondary">{item.description}</p>
                    )}
                    {onContactShelter && item.status === "available" && (
                      <button
                        type="button"
                        className="btn btn-primary btn-sm mt-3"
                        onClick={() => onContactShelter(item)}
                      >
                        Contact shelter
                      </button>
                    )}
                    {onRequestPurchase && item.status === "available" && (
                      <button
                        type="button"
                        className="btn btn-success btn-sm mt-3 ms-2"
                        onClick={() => onRequestPurchase(item)}
                      >
                        Request to purchase
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <nav aria-label="Dog search results pagination" className="d-flex justify-content-center mt-3">
          <ul className="pagination pagination-sm mb-0">
            <li className={`page-item ${validCurrentPage === 1 ? "disabled" : ""}`}>
              <button
                type="button"
                className="page-link"
                onClick={() => goToPage(validCurrentPage - 1)}
                disabled={validCurrentPage === 1}
                aria-label="Previous page"
              >
                <i className="bi bi-chevron-left me-1" aria-hidden="true"></i>
                Prev
              </button>
            </li>

            {serverPagination ? (
              <li className="page-item disabled" aria-current="page">
                <span className="page-link">Page {validCurrentPage} of {totalPages}</span>
              </li>
            ) : Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <li
                key={pageNum}
                className={`page-item ${pageNum === validCurrentPage ? "active" : ""}`}
              >
                <button
                  type="button"
                  className="page-link"
                  onClick={() => goToPage(pageNum)}
                >
                  {pageNum}
                </button>
              </li>
            ))}

            <li className={`page-item ${validCurrentPage === totalPages ? "disabled" : ""}`}>
              <button
                type="button"
                className="page-link"
                onClick={() => goToPage(validCurrentPage + 1)}
                disabled={validCurrentPage === totalPages}
                aria-label="Next page"
              >
                Next
                <i className="bi bi-chevron-right ms-1" aria-hidden="true"></i>
              </button>
            </li>
          </ul>
        </nav>
      )}
      {selectedPhoto && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
          role="dialog"
          aria-modal="true"
          aria-label="Larger dog photo"
          onClick={() => setSelectedPhoto(null)}
          style={{ zIndex: 1080, backgroundColor: "rgba(0, 0, 0, 0.85)" }}
        >
          <button
            type="button"
            className="btn btn-light position-absolute top-0 end-0 m-3"
            aria-label="Close larger photo"
            onClick={() => setSelectedPhoto(null)}
          >
            <i className="bi bi-x-lg" aria-hidden="true"></i>
          </button>
          <img
            src={selectedPhoto.src}
            alt={selectedPhoto.alt}
            onClick={(event) => event.stopPropagation()}
            style={{ maxWidth: "95vw", maxHeight: "90vh", objectFit: "contain" }}
          />
        </div>
      )}
    </div>
  );
}

export default CardList;
