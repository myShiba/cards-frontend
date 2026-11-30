const USER_ID = "60c72b2f9b1d8b2bad000001";

describe("03 - Card Creation & Management", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.fixture("cards.json").then((data) => {
      // The cards page loads the user's cards as soon as it opens
      cy.intercept("GET", "**/api/users/*/dogs*", {
        statusCode: 200,
        body: data.mockCardList,
      }).as("loadCards");
    });
    cy.setSession({ id: USER_ID, firstName: "John", lastName: "Aedo", role: "shelter" });
    cy.visit("/dogs");
    cy.wait("@loadCards");
  });

  it("should render all shelter listing form inputs", () => {
    cy.contains("h2", "Add a Shelter Dog").should("be.visible");

    cy.get("#cardText")
      .should("be.visible")
      .and("have.attr", "placeholder", "Dog Name");

    cy.get("#breed")
      .should("be.visible")
      .and("have.attr", "placeholder", "Breed");

    cy.get("#price")
      .should("be.visible")
      .and("have.attr", "placeholder", "0.00")
      .and("have.attr", "type", "number");

    cy.get("#location")
      .should("be.visible")
      .and("have.attr", "placeholder", "Location");

    cy.get("#description").should("be.visible");
    cy.get("#gender").should("be.visible").find("option").should("have.length", 4);
    cy.get("#intakeDate").should("be.visible").and("have.attr", "type", "date");
    cy.get("#size").should("be.visible").find("option").should("have.length", 5);

    cy.get("#addCardButton")
      .should("be.visible")
      .and("contain.text", "Add Dog");

    cy.get("#cardAddResult").should("have.class", "d-none");
  });

  it("should successfully add a new card and reset form inputs", () => {
    cy.fixture("cards.json").then((data) => {
      cy.intercept("POST", `**/api/users/${USER_ID}/dogs`, {
        statusCode: 201,
        body: { _id: "card_99", ...data.newCard, userId: USER_ID },
      }).as("addCardRequest");

      cy.addCardByUI(data.newCard);

      cy.wait("@addCardRequest").then((interception) => {
        expect(interception.request.headers.authorization).to.eq("Bearer test-token");
        expect(interception.request.body).to.deep.equal(data.newCard);
      });

      // Verify success badge
      cy.get("#cardAddResult")
        .should("be.visible")
        .and("not.have.class", "d-none")
        .and("contain.text", "Dog has been added to the shelter listings");

      // Verify form fields were cleared
      cy.get("#cardText").should("have.value", "");
      cy.get("#breed").should("have.value", "");
      cy.get("#price").should("have.value", "");
      cy.get("#location").should("have.value", "");
      cy.get("#description").should("have.value", "");
      cy.get("#gender").should("have.value", "");
      cy.get("#intakeDate").should("have.value", "");
      cy.get("#size").should("have.value", "");

      // The new card joins the list (8 cards + 1)
      cy.contains("of 9 dog(s)").should("be.visible");
    });
  });

  it("should show the API's error when a card can't be added", () => {
    cy.intercept("POST", `**/api/users/${USER_ID}/dogs`, {
      statusCode: 409,
      body: { error: "You already have a dog with that name" },
    }).as("duplicate");

    cy.addCardByUI({ name: "Bugs Bunny" });
    cy.wait("@duplicate");

    cy.get("#cardAddResult")
      .should("be.visible")
      .and("contain.text", "You already have a dog with that name");
  });

  it("should successfully delete a card", () => {
    cy.intercept("DELETE", "**/api/dogs/card_01", { statusCode: 204 }).as("deleteCard");

    cy.get("#cardListContainer .card").first().within(() => {
      cy.get("button[aria-label='Delete Dog']").click();
    });

    cy.wait("@deleteCard");
    cy.get("#cardListContainer").should("not.contain", "Bugs Bunny");
    cy.get("#cardAddResult").should("contain.text", "Dog listing removed successfully");
  });

  it("should successfully edit a card", () => {
    cy.intercept("PATCH", "**/api/dogs/card_01", {
      statusCode: 200,
      body: {
        _id: "card_01",
        name: "Bugs Bunny (Updated)",
        breed: "Tune Squad",
        price: 15000,
        location: "Warner Collectibles",
        userId: USER_ID,
      },
    }).as("updateCard");

    cy.get("#cardListContainer .card").first().within(() => {
      cy.get("button[aria-label='Edit Bugs Bunny']").click();
    });

    // Clicking Edit loads the card into the form
    cy.contains("h2", "Edit Dog Listing").should("be.visible");
    cy.get("#cardText").should("have.value", "Bugs Bunny");
    cy.get("#cardText").clear().type("Bugs Bunny (Updated)");
    cy.get("#addCardButton").should("contain.text", "Update Listing").click();

    cy.wait("@updateCard")
      .its("request.body.name")
      .should("eq", "Bugs Bunny (Updated)");
    cy.get("#cardAddResult").should("contain.text", "Dog listing updated successfully!");
    cy.contains("h3", "Bugs Bunny (Updated)").should("be.visible");
    cy.contains("h2", "Add a Shelter Dog").should("be.visible");
  });

  it("should upload and display photos on a dog listing", () => {
    const updatedDog = {
      _id: "card_01",
      name: "Bugs Bunny",
      breed: "Tune Squad",
      userId: USER_ID,
      photos: ["new-photo.png"],
    };
    cy.intercept("PATCH", "**/api/dogs/card_01", {
      statusCode: 200,
      body: updatedDog,
    }).as("updateDog");
    cy.intercept("POST", "**/api/dogs/card_01/photos", {
      statusCode: 200,
      body: updatedDog,
    }).as("uploadPhotos");

    cy.get("#cardListContainer .card").first().within(() => {
      cy.get("button[aria-label='Edit Bugs Bunny']").click();
    });
    cy.get("#dogPhotos").selectFile({
      contents: Cypress.Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jC4sAAAAASUVORK5CYII=",
        "base64",
      ),
      fileName: "poppy.png",
      mimeType: "image/png",
    });
    cy.get("#addCardButton").click();

    cy.wait("@updateDog");
    cy.wait("@uploadPhotos").then(({ request }) => {
      expect(request.headers["content-type"]).to.include("multipart/form-data");
    });
    cy.get('#cardListContainer img[alt="Bugs Bunny"]')
      .should("have.attr", "src")
      .and("include", "/uploads/new-photo.png");
  });

  it("should cancel an edit without saving", () => {
    cy.get("#cardListContainer .card").first().within(() => {
      cy.get("button[aria-label='Edit Bugs Bunny']").click();
    });

    cy.get("#cancelEditButton").click();
    cy.contains("h2", "Add a Shelter Dog").should("be.visible");
    cy.get("#cardText").should("have.value", "");
  });

  it("should not let adopter accounts manage dog listings", () => {
    cy.clearSession();
    cy.setSession({ id: USER_ID, role: "user" });
    cy.intercept("GET", "**/api/dogs*", {
      statusCode: 200,
      body: { dogs: [], page: 1, limit: 12, total: 0, pages: 0 },
    }).as("browseDogs");
    cy.visit("/dogs");
    cy.wait("@browseDogs");

    cy.contains("h2", "Browse Available Dogs").should("be.visible");
    cy.get("button").contains("My Listings").should("not.exist");
    cy.get("#addCardButton").should("not.exist");
    cy.get("#cardListContainer button[aria-label='Delete Dog']").should("not.exist");
    cy.get("#cardListContainer button[aria-label='Edit Card']").should("not.exist");
  });
});
