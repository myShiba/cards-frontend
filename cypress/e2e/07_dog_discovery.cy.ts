const DOG = {
  _id: "listing_01",
  name: "Poppy",
  breed: "Beagle",
  age: 2,
  size: "small",
  location: "Orlando, FL",
  status: "available",
  shelterName: "Happy Tails Rescue",
  photos: ["poppy.png"],
  isFavorite: false,
};

describe("07 - Dog Discovery & Saved Dogs", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    cy.setSession({ id: "60c72b2f9b1d8b2bad000001", role: "user" });
    cy.intercept("GET", "**/api/dogs*", (request) => {
      const isFavoritesView = request.query.favoritesOnly === "true";
      request.reply({
        statusCode: 200,
        body: {
          dogs: [{ ...DOG, isFavorite: isFavoritesView }],
          page: Number(request.query.page ?? 1),
          limit: 12,
          total: 1,
          pages: 1,
        },
      });
    }).as("dogCatalog");
    cy.visit("/dogs");
    cy.wait("@dogCatalog");
  });

  it("shows cross-shelter listings, photos, and server-side filters", () => {
    cy.contains("h2", "Browse Available Dogs").should("be.visible");
    cy.contains("Shelter: Happy Tails Rescue").should("be.visible");
    cy.get('img[alt="Poppy"]')
      .should("be.visible")
      .and("have.attr", "src")
      .and("include", "/uploads/poppy.png");

    cy.intercept("GET", "**/api/dogs*", (request) => {
      if (request.query.search === "Beagle") request.alias = "filteredCatalog";
    });
    cy.get("#catalogSearch").type("Beagle");
    cy.get("#catalogLocation").type("Orlando");
    cy.get("#catalogSize").select("small");
    cy.get("#catalogMinAge").type("1");
    cy.get("#catalogMaxAge").type("3");
    cy.contains("button", "Apply filters").click();

    cy.wait("@filteredCatalog").then(({ request }) => {
      expect(request.url).to.include("search=Beagle");
      expect(request.url).to.include("location=Orlando");
      expect(request.url).to.include("size=small");
      expect(request.url).to.include("minAge=1");
      expect(request.url).to.include("maxAge=3");
    });
  });

  it("opens a dog photo larger and closes the viewer with Escape", () => {
    cy.get('button[aria-label="View Poppy photo larger"]').click();
    cy.get('[role="dialog"][aria-label="Larger dog photo"]')
      .should("be.visible")
      .find("img")
      .should("have.attr", "src")
      .and("include", "/uploads/poppy.png");

    cy.get("body").type("{esc}");
    cy.get('[role="dialog"][aria-label="Larger dog photo"]').should("not.exist");
  });

  it("saves a dog and shows it in the Saved Dogs view", () => {
    cy.intercept("GET", "**/api/dogs*", (request) => {
      if (request.query.favoritesOnly === "true") request.alias = "savedCatalog";
    });
    cy.intercept("PUT", "**/api/favorites/listing_01", { statusCode: 204 }).as("saveDog");
    cy.get('button[aria-label="Save Poppy to saved dogs"]').click();
    cy.wait("@saveDog");
    cy.get('button[aria-label="Remove Poppy from saved dogs"]')
      .should("have.attr", "aria-pressed", "true");

    cy.contains("button", "Saved Dogs").click();
    cy.wait("@savedCatalog").its("request.url").should("include", "favoritesOnly=true");
    cy.contains("h2", "Saved Dogs").should("be.visible");
    cy.get('button[aria-label="Remove Poppy from saved dogs"]')
      .should("have.attr", "aria-pressed", "true");
  });
});
