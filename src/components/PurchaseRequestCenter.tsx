import { useEffect, useState } from "react";
import { apiFetch } from "../utils/api";
import { getSession } from "../utils/session";

interface Participant {
  firstName?: string;
  lastName?: string;
  shelterName?: string;
}

interface PurchaseRequest {
  _id: string;
  dogId: {
    _id: string;
    name: string;
    breed?: string;
    photos: string[];
    status: string;
    price?: number;
  } | null;
  adopterId: Participant;
  shelterId: Participant;
  status: "pending" | "accepted" | "declined" | "completed";
  createdAt: string;
}

interface PurchaseRequestCenterProps {
  initialRequestId: string | null;
  refreshVersion: number;
}

function PurchaseRequestCenter({
  initialRequestId,
  refreshVersion,
}: PurchaseRequestCenterProps) {
  const isShelter = getSession()?.role === "shelter";
  const [requests, setRequests] = useState<PurchaseRequest[]>([]);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(initialRequestId);
  const [requestToAccept, setRequestToAccept] = useState<PurchaseRequest | null>(null);
  const [requestToComplete, setRequestToComplete] = useState<PurchaseRequest | null>(null);
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<PurchaseRequest[]>("api/purchase-requests")
      .then((response) => {
        if (!active) return;
        if (!response.ok) {
          setError(response.error ?? "Could not load purchase requests.");
          return;
        }
        setRequests(response.data);
        setSelectedRequestId((current) => {
          if (current && response.data.some((item) => item._id === current)) return current;
          if (initialRequestId && response.data.some((item) => item._id === initialRequestId)) {
            return initialRequestId;
          }
          return response.data[0]?._id ?? null;
        });
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : String(requestError));
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialRequestId, refreshVersion]);

  const selectedRequest = requests.find((item) => item._id === selectedRequestId) ?? null;

  async function updateRequest(
    request: PurchaseRequest,
    status: "accepted" | "declined" | "completed",
  ): Promise<void> {
    setIsUpdating(true);
    setError("");
    try {
      const response = await apiFetch<{ status: PurchaseRequest["status"]; dogStatus: string }>(
        `api/purchase-requests/${request._id}/status`,
        { method: "PATCH", body: { status } },
      );
      if (!response.ok) {
        setError(response.error ?? "Could not update this purchase request.");
        return;
      }
      setRequests((current) =>
        current.map((item) =>
          item._id === request._id
            ? {
                ...item,
                status: response.data.status,
                dogId: item.dogId
                  ? { ...item.dogId, status: response.data.dogStatus }
                  : item.dogId,
              }
            : item,
        ),
      );
      setRequestToAccept(null);
      setRequestToComplete(null);
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : String(requestError));
    } finally {
      setIsUpdating(false);
    }
  }

  function displayName(request: PurchaseRequest): string {
    if (isShelter) {
      return `${request.adopterId.firstName ?? ""} ${request.adopterId.lastName ?? ""}`.trim() || "Adopter";
    }
    return request.shelterId.shelterName || "Shelter";
  }

  return (
    <section aria-labelledby="purchaseRequestsTitle">
      <h2 id="purchaseRequestsTitle" className="h4 fw-bold mb-3">
        {isShelter ? "Purchase requests" : "My purchase requests"}
      </h2>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      {isLoading ? (
        <p role="status">Loading purchase requests...</p>
      ) : requests.length === 0 ? (
        <p className="text-secondary">No purchase requests yet.</p>
      ) : (
        <div className="row g-3">
          <div className="col-12 col-lg-4">
            <div className="list-group" aria-label="Purchase requests">
              {requests.map((request) => (
                <button
                  key={request._id}
                  type="button"
                  className={`list-group-item list-group-item-action ${selectedRequestId === request._id ? "active" : ""}`}
                  onClick={() => {
                    setError("");
                    setSelectedRequestId(request._id);
                  }}
                >
                  <span className="d-flex justify-content-between gap-2">
                    <strong>{request.dogId?.name ?? "Dog listing"}</strong>
                    <span className="badge text-bg-secondary">{request.status}</span>
                  </span>
                  <span className="small d-block">{displayName(request)}</span>
                  <span className="small d-block opacity-75">
                    {new Date(request.createdAt).toLocaleDateString()}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="col-12 col-lg-8">
            {selectedRequest && (
              <article className="card">
                <div className="card-body">
                  <h3 className="h5">{selectedRequest.dogId?.name ?? "Dog listing"}</h3>
                  <p className="mb-1">
                    {isShelter ? "Requested by" : "Shelter"}: <strong>{displayName(selectedRequest)}</strong>
                  </p>
                  {selectedRequest.dogId?.breed && (
                    <p className="mb-1">Breed: {selectedRequest.dogId.breed}</p>
                  )}
                  {selectedRequest.dogId?.price !== undefined && (
                    <p className="mb-1">Listed adoption fee: ${selectedRequest.dogId.price.toFixed(2)}</p>
                  )}
                  <p className="mb-3">Request status: <strong>{selectedRequest.status}</strong></p>
                  {selectedRequest.status === "pending" && isShelter && (
                    <div className="d-flex gap-2">
                      <button
                        type="button"
                        className="btn btn-success"
                        onClick={() => setRequestToAccept(selectedRequest)}
                      >
                        Accept request
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-danger"
                        disabled={isUpdating}
                        onClick={() => void updateRequest(selectedRequest, "declined")}
                      >
                        Decline
                      </button>
                    </div>
                  )}
                  {selectedRequest.status === "accepted" && (
                    <div className="alert alert-success mb-0">
                      <p className="mb-2">
                        {isShelter
                          ? "You accepted this request. The dog is reserved as pending."
                          : "The shelter accepted your request. Please contact them to arrange next steps."}
                      </p>
                      {isShelter && (
                        <button
                          type="button"
                          className="btn btn-success"
                          onClick={() => setRequestToComplete(selectedRequest)}
                        >
                          Mark adoption complete
                        </button>
                      )}
                    </div>
                  )}
                  {selectedRequest.status === "declined" && (
                    <p className="alert alert-secondary mb-0">This purchase request was declined.</p>
                  )}
                  {selectedRequest.status === "completed" && (
                    <p className="alert alert-success mb-0">
                      {isShelter
                        ? "Adoption complete. The dog is marked as adopted."
                        : "The shelter marked this adoption as complete."}
                    </p>
                  )}
                </div>
              </article>
            )}
          </div>
        </div>
      )}
      {requestToAccept && (
        <div className="modal d-block" role="dialog" aria-modal="true" aria-labelledby="acceptRequestTitle">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h3 className="modal-title fs-5" id="acceptRequestTitle">Accept purchase request?</h3>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  onClick={() => setRequestToAccept(null)}
                  disabled={isUpdating}
                />
              </div>
              <div className="modal-body">
                Accept {displayName(requestToAccept)}'s request for {requestToAccept.dogId?.name ?? "this dog"}?
                Accepting reserves the dog as pending; no payment is processed.
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setRequestToAccept(null)}
                  disabled={isUpdating}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-success"
                  disabled={isUpdating}
                  onClick={() => void updateRequest(requestToAccept, "accepted")}
                >
                  {isUpdating ? "Accepting..." : "Confirm acceptance"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {requestToComplete && (
        <div className="modal d-block" role="dialog" aria-modal="true" aria-labelledby="completeAdoptionTitle">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header">
                <h3 className="modal-title fs-5" id="completeAdoptionTitle">Complete this adoption?</h3>
                <button
                  type="button"
                  className="btn-close"
                  aria-label="Close"
                  onClick={() => setRequestToComplete(null)}
                  disabled={isUpdating}
                />
              </div>
              <div className="modal-body">
                Mark {requestToComplete.dogId?.name ?? "this dog"} as adopted and complete this request?
                This removes the dog from available listings.
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setRequestToComplete(null)}
                  disabled={isUpdating}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-success"
                  disabled={isUpdating}
                  onClick={() => void updateRequest(requestToComplete, "completed")}
                >
                  {isUpdating ? "Completing..." : "Confirm completion"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export default PurchaseRequestCenter;
