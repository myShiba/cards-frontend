export {};

const DOG = {
  _id: "listing_inquiry_01",
  name: "Poppy",
  breed: "Beagle",
  age: 2,
  size: "small",
  location: "Orlando, FL",
  status: "available",
  shelterName: "Happy Tails Rescue",
  photos: [],
  isFavorite: false,
};

const INQUIRY = {
  _id: "inquiry_01",
  dogId: { _id: DOG._id, name: DOG.name, photos: [], status: "available" },
  adopterId: { firstName: "Alex", lastName: "Adopter" },
  shelterId: { shelterName: DOG.shelterName },
  status: "open",
  lastMessageAt: "2026-11-29T12:00:00.000Z",
};

describe("08 - Adoption Inquiries", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.setSession({ id: "60c72b2f9b1d8b2bad000001", role: "user" });
    cy.intercept("GET", "**/api/dogs*", {
      statusCode: 200,
      body: { dogs: [DOG], page: 1, limit: 12, total: 1, pages: 1 },
    }).as("dogCatalog");
    cy.visit("/dogs");
    cy.wait("@dogCatalog");
  });

  it("starts an inquiry and opens its persisted conversation", () => {
    cy.intercept("POST", `**/api/dogs/${DOG._id}/inquiries`, {
      statusCode: 201,
      body: { inquiryId: INQUIRY._id, status: "open" },
    }).as("createInquiry");
    cy.intercept("GET", "**/api/inquiries", {
      statusCode: 200,
      body: [INQUIRY],
    }).as("listInquiries");
    cy.intercept("GET", `**/api/inquiries/${INQUIRY._id}/messages`, {
      statusCode: 200,
      body: [{
        _id: "message_01",
        inquiryId: INQUIRY._id,
        senderId: "60c72b2f9b1d8b2bad000001",
        body: "I would like to meet Poppy.",
        createdAt: "2026-11-29T12:00:00.000Z",
      }],
    }).as("loadMessages");

    cy.contains("button", "Contact shelter").click();
    cy.get("#inquiryMessage").type("I would like to meet Poppy.");
    cy.contains("button", "Send inquiry").click();

    cy.wait("@createInquiry");
    cy.wait("@listInquiries");
    cy.wait("@loadMessages");
    cy.contains("h2", "My inquiries").should("be.visible");
    cy.contains("I would like to meet Poppy.").should("be.visible");
    cy.contains("Happy Tails Rescue").should("be.visible");
  });
});
