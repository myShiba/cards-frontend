import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { io, type Socket } from "socket.io-client";
import { apiFetch } from "../utils/api";
import { buildPath } from "../utils/buildPath";
import { getSession } from "../utils/session";

interface Participant {
  firstName?: string;
  lastName?: string;
  shelterName?: string;
}

interface Inquiry {
  _id: string;
  dogId: { _id: string; name: string; photos: string[]; status: string } | null;
  adopterId: Participant;
  shelterId: Participant;
  status: "open" | "closed";
  lastMessageAt: string;
}

interface ChatMessage {
  _id: string;
  inquiryId: string;
  senderId: string;
  body: string;
  createdAt: string;
}

interface SocketAck {
  ok?: boolean;
  error?: string;
  message?: ChatMessage;
}

interface InquiryCenterProps {
  initialInquiryId: string | null;
}

function InquiryCenter({ initialInquiryId }: InquiryCenterProps) {
  const session = getSession();
  const isShelter = session?.role === "shelter";
  const sessionId = session?.id;
  const sessionToken = session?.token;
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [selectedInquiryId, setSelectedInquiryId] = useState<string | null>(initialInquiryId);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesInquiryId, setMessagesInquiryId] = useState<string | null>(null);
  const [draftMessage, setDraftMessage] = useState("");
  const [error, setError] = useState("");
  const [socketStatus, setSocketStatus] = useState("Connecting to chat...");
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const selectedInquiryRef = useRef<string | null>(selectedInquiryId);
  useEffect(() => {
    selectedInquiryRef.current = selectedInquiryId;
  }, [selectedInquiryId]);

  const refreshInquiries = useCallback(async () => {
    try {
      const response = await apiFetch<Inquiry[]>("api/inquiries");
      if (!response.ok) {
        setError(response.error ?? "Could not load inquiries.");
        return;
      }
      setInquiries(response.data);
      setSelectedInquiryId((current) =>
        current && response.data.some((item) => item._id === current)
          ? current
          : response.data[0]?._id ?? null,
      );
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : String(requestError));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    apiFetch<Inquiry[]>("api/inquiries")
      .then((response) => {
        if (!active) return;
        if (!response.ok) {
          setError(response.error ?? "Could not load inquiries.");
          return;
        }
        setInquiries(response.data);
        setSelectedInquiryId(
          initialInquiryId && response.data.some((item) => item._id === initialInquiryId)
            ? initialInquiryId
            : response.data[0]?._id ?? null,
        );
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
  }, [initialInquiryId]);

  useEffect(() => {
    if (!sessionToken) return;

    const client = io(buildPath(""), { auth: { token: sessionToken } });
    const onConnect = () => {
      setSocketStatus("Connected");
      const inquiryId = selectedInquiryRef.current;
      if (inquiryId) client.emit("inquiry:join", { inquiryId });
    };
    const onDisconnect = () => setSocketStatus("Disconnected");
    const onConnectError = () => setSocketStatus("Chat connection failed");
    const onMessage = (message: ChatMessage) => {
      if (message.inquiryId === selectedInquiryRef.current) {
        setMessagesInquiryId(message.inquiryId);
        setMessages((current) =>
          current.some((item) => item._id === message._id) ? current : [...current, message],
        );
      }
      void refreshInquiries();
    };
    const onInquiryChanged = () => {
      void refreshInquiries();
    };

    client.on("connect", onConnect);
    client.on("disconnect", onDisconnect);
    client.on("connect_error", onConnectError);
    client.on("inquiry:message", onMessage);
    client.on("inquiry:created", onInquiryChanged);
    client.on("inquiry:updated", onInquiryChanged);
    setSocket(client);

    return () => {
      client.off("connect", onConnect);
      client.off("disconnect", onDisconnect);
      client.off("connect_error", onConnectError);
      client.off("inquiry:message", onMessage);
      client.off("inquiry:created", onInquiryChanged);
      client.off("inquiry:updated", onInquiryChanged);
      client.disconnect();
    };
  }, [refreshInquiries, sessionToken]);

  useEffect(() => {
    if (!selectedInquiryId) return;

    let active = true;
    if (socket?.connected) {
      socket.emit("inquiry:join", { inquiryId: selectedInquiryId }, (ack: SocketAck) => {
        if (ack.error && active) setError(ack.error);
      });
    }

    apiFetch<ChatMessage[]>(`api/inquiries/${selectedInquiryId}/messages`)
      .then((response) => {
        if (!active) return;
        if (!response.ok) {
          setError(response.error ?? "Could not load this conversation.");
          return;
        }
        setError("");
        setMessages((current) => {
          const retained = current.filter((message) => message.inquiryId === selectedInquiryId);
          const merged = new Map([...response.data, ...retained].map((message) => [message._id, message]));
          return [...merged.values()].sort(
            (left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
          );
        });
        setMessagesInquiryId(selectedInquiryId);
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(requestError instanceof Error ? requestError.message : String(requestError));
        }
      });

    return () => {
      active = false;
      socket?.emit("inquiry:leave", { inquiryId: selectedInquiryId });
    };
  }, [selectedInquiryId, socket]);

  const selectedInquiry = inquiries.find((item) => item._id === selectedInquiryId) ?? null;

  async function sendMessage(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const body = draftMessage.trim();
    if (!socket?.connected || !selectedInquiryId || !body || body.length > 2000) {
      setError("Connect to chat and enter a message of 1 to 2000 characters.");
      return;
    }

    setIsSending(true);
    setError("");
    socket.timeout(5000).emit(
      "inquiry:message:send",
      { inquiryId: selectedInquiryId, body },
      (timeoutError: Error | null, response: SocketAck) => {
        setIsSending(false);
        if (timeoutError || !response?.ok || !response.message) {
          setError(response?.error ?? "Message could not be sent. Please try again.");
          return;
        }
        setMessages((current) =>
          current.some((item) => item._id === response.message!._id)
            ? current
            : [...current, response.message!],
        );
        setMessagesInquiryId(selectedInquiryId);
        setDraftMessage("");
        void refreshInquiries();
      },
    );
  }

  async function updateStatus(status: "open" | "closed"): Promise<void> {
    if (!selectedInquiryId || !selectedInquiry) return;
    setIsUpdatingStatus(true);
    setError("");
    try {
      const response = await apiFetch<{ status: "open" | "closed" }>(
        `api/inquiries/${selectedInquiryId}/status`,
        { method: "PATCH", body: { status } },
      );
      if (!response.ok) {
        setError(response.error ?? "Could not update inquiry status.");
        return;
      }
      setInquiries((current) =>
        current.map((item) =>
          item._id === selectedInquiryId ? { ...item, status: response.data.status } : item,
        ),
      );
    } catch (requestError: unknown) {
      setError(requestError instanceof Error ? requestError.message : String(requestError));
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  const otherParticipant = selectedInquiry
    ? isShelter
      ? `${selectedInquiry.adopterId.firstName ?? ""} ${selectedInquiry.adopterId.lastName ?? ""}`.trim()
      : selectedInquiry.shelterId.shelterName
    : "";

  return (
    <section aria-labelledby="inquiryCenterTitle">
      <h2 id="inquiryCenterTitle" className="h4 fw-bold mb-3">
        {isShelter ? "Adoption inquiries" : "My inquiries"}
      </h2>
      {error && <div className="alert alert-danger" role="alert">{error}</div>}
      <p className="small text-secondary" role="status">{socketStatus}</p>
      {isLoading ? (
        <p role="status">Loading inquiries...</p>
      ) : inquiries.length === 0 ? (
        <p className="text-secondary">No inquiries yet.</p>
      ) : (
        <div className="row g-3">
          <div className="col-12 col-lg-4">
            <div className="list-group" aria-label="Inquiry conversations">
              {inquiries.map((inquiry) => {
                const participant = isShelter
                  ? `${inquiry.adopterId.firstName ?? ""} ${inquiry.adopterId.lastName ?? ""}`.trim()
                  : inquiry.shelterId.shelterName;
                return (
                  <button
                    key={inquiry._id}
                    type="button"
                    className={`list-group-item list-group-item-action ${selectedInquiryId === inquiry._id ? "active" : ""}`}
                    onClick={() => {
                      setError("");
                      setSelectedInquiryId(inquiry._id);
                    }}
                  >
                    <span className="d-flex justify-content-between gap-2">
                      <strong>{inquiry.dogId?.name ?? "Dog listing"}</strong>
                      <span className="badge text-bg-secondary">{inquiry.status}</span>
                    </span>
                    <span className="small d-block">{participant || (isShelter ? "Adopter" : "Shelter")}</span>
                    <span className="small d-block opacity-75">
                      {new Date(inquiry.lastMessageAt).toLocaleDateString()}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="col-12 col-lg-8">
            {selectedInquiry && (
              <div className="card">
                <div className="card-header d-flex justify-content-between align-items-center gap-2">
                  <div>
                    <strong>{selectedInquiry.dogId?.name ?? "Dog listing"}</strong>
                    <span className="text-secondary ms-2">{otherParticipant || "Conversation"}</span>
                  </div>
                  {isShelter && (
                    <select
                      className="form-select form-select-sm w-auto"
                      aria-label="Inquiry status"
                      value={selectedInquiry.status}
                      disabled={isUpdatingStatus}
                      onChange={(event) => void updateStatus(event.target.value as "open" | "closed")}
                    >
                      <option value="open">Open</option>
                      <option value="closed">Closed</option>
                    </select>
                  )}
                  {!isShelter && <span className="badge text-bg-secondary">{selectedInquiry.status}</span>}
                </div>
                <div className="card-body d-flex flex-column gap-2" style={{ maxHeight: "55vh", overflowY: "auto" }}>
                  {(messagesInquiryId === selectedInquiryId ? messages : []).map((message) => {
                    const isOwnMessage = message.senderId === sessionId;
                    return (
                      <div key={message._id} className={`d-flex ${isOwnMessage ? "justify-content-end" : "justify-content-start"}`}>
                        <div className={`rounded-3 px-3 py-2 ${isOwnMessage ? "bg-primary text-white" : "bg-light"}`} style={{ maxWidth: "85%" }}>
                          <p className="mb-1 text-break">{message.body}</p>
                          <time className="small opacity-75" dateTime={message.createdAt}>
                            {new Date(message.createdAt).toLocaleString()}
                          </time>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="card-footer">
                  <form onSubmit={sendMessage}>
                    <label htmlFor="replyMessage" className="visually-hidden">Write a message</label>
                    <div className="input-group">
                      <textarea
                        id="replyMessage"
                        className="form-control"
                        rows={2}
                        maxLength={2000}
                        value={draftMessage}
                        onChange={(event) => setDraftMessage(event.target.value)}
                        placeholder={selectedInquiry.status === "open" ? "Write a message..." : "This inquiry is closed"}
                        disabled={!socket?.connected || selectedInquiry.status !== "open" || isSending}
                      />
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={!socket?.connected || selectedInquiry.status !== "open" || isSending || !draftMessage.trim()}
                      >
                        {isSending ? "Sending..." : "Send"}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default InquiryCenter;
