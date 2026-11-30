export {};

const DOG = {
  _id: "purchase_dog_01",
  name: "Poppy",
  breed: "Beagle",
  age: 2,
  size: "small",
  location: "Orlando, FL",
  status: "available",
  shelterName: "Happy Tails Rescue",
  photos: [],
  price: 250,
  isFavorite: false,
};

const PURCHASE_REQUEST = {
  _id: "purchase_request_01",
  dogId: {
    _id: DOG._id,
    name: DOG.name,
    breed: DOG.breed,
    photos: [],
    status: "available",
    price: DOG.price,
  },
  adopterId: { firstName: "Alex", lastName: "Adopter" },
  shelterId: { shelterName: DOG.shelterName },
  status: "pending",
  createdAt: "2026-11-30T12:00:00.000Z",
};

describe("09 - Purchase Requests", () => {
  it("lets adopters submit and review purchase requests", () => {
    cy.clearLocalStorage();
    cy.setSession({ id: "60c72b2f9b1d8b2bad000001", role: "user" });
    cy.intercept("GET", "**/api/dogs*", {
      statusCode: 200,
      body: { dogs: [DOG], page: 1, limit: 12, total: 1, pages: 1 },
    }).as("dogCatalog");
    cy.intercept("POST", `**/api/dogs/${DOG._id}/purchase-requests`, {
      statusCode: 201,
      body: { requestId: PURCHASE_REQUEST._id, status: "pending" },
    }).as("createPurchaseRequest");
    cy.intercept("GET", "**/api/purchase-requests", {
      statusCode: 200,
      body: [PURCHASE_REQUEST],
    }).as("listPurchaseRequests");

    cy.visit("/dogs");
    cy.wait("@dogCatalog");
    cy.contains("button", "Request to purchase").click();
    cy.contains("Listed adoption fee: $250.00").should("be.visible");
    cy.contains("button", "Send purchase request").click();

    cy.wait("@createPurchaseRequest");
    cy.wait("@listPurchaseRequests");
    cy.contains("h2", "My purchase requests").should("be.visible");
    cy.contains("Request status:").parent().should("contain.text", "pending");
    cy.contains("Listed adoption fee: $250.00").should("be.visible");
  });

  it("lets shelters accept a request and mark the adoption complete", () => {
    cy.clearLocalStorage();
    cy.setSession({ id: "60c72b2f9b1d8b2bad000002", role: "shelter" });
    cy.intercept("GET", "**/api/purchase-requests", {
      statusCode: 200,
      body: [PURCHASE_REQUEST],
    }).as("listPurchaseRequests");
    cy.intercept("PATCH", `**/api/purchase-requests/${PURCHASE_REQUEST._id}/status`, (request) => {
      const completed = request.body.status === "completed";
      request.reply({
        statusCode: 200,
        body: {
          requestId: PURCHASE_REQUEST._id,
          status: completed ? "completed" : "accepted",
          dogStatus: completed ? "adopted" : "pending",
        },
      });
    }).as("acceptPurchaseRequest");

    cy.visit("/dogs");
    cy.contains("button", "Purchase Requests").click();
    cy.wait("@listPurchaseRequests");
    cy.contains("Alex Adopter").should("be.visible");
    cy.contains("button", "Accept request").click();
    cy.contains("h3", "Accept purchase request?").should("be.visible");
    cy.contains("button", "Confirm acceptance").click();
    cy.wait("@acceptPurchaseRequest").its("request.body").should("deep.equal", { status: "accepted" });
    cy.contains("The dog is reserved as pending").should("be.visible");
    cy.contains("button", "Mark adoption complete").click();
    cy.contains("h3", "Complete this adoption?").should("be.visible");
    cy.contains("button", "Confirm completion").click();
    cy.wait("@acceptPurchaseRequest").its("request.body").should("deep.equal", { status: "completed" });
    cy.contains("Adoption complete. The dog is marked as adopted.").should("be.visible");
  });
});
