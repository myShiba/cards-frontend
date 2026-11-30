describe("01 - Authentication & User Registration Flows", () => {
  beforeEach(() => {
    cy.clearLocalStorage();
    // The cards page loads the user's cards as soon as it opens
    cy.intercept("GET", "**/api/users/*/dogs*", { statusCode: 200, body: [] });
    cy.visit("/");
  });

  it("should render the login page with all expected UI components and branding", () => {
    // Header check
    cy.get("#title")
      .should("be.visible")
      .and("contain.text", "MyShiba Dog Shelter Manager");

    // Login card container
    cy.get("#loginDiv").should("be.visible");
    cy.get("h2").should("contain.text", "Account Login");
    cy.get("#inner-title").should("contain.text", "Welcome to MyShiba");

    // Form inputs and buttons
    cy.get("#loginName")
      .should("be.visible")
      .and("have.attr", "placeholder", "Username")
      .and("have.attr", "required");

    cy.get("#loginPassword")
      .should("be.visible")
      .and("have.attr", "type", "password")
      .and("have.attr", "required");

    cy.get("#loginButton")
      .should("be.visible")
      .and("contain.text", "Sign In")
      .and("not.be.disabled");

    // Feedback message should initially be hidden
    cy.get("#loginResult").should("have.class", "d-none");
  });

  it("should enforce required form validation on empty login submit", () => {
    cy.get("#loginButton").click();
    // HTML5 validation prevents form submission
    cy.get("#loginName:invalid").should("exist");
  });

  it("should show an error message when login credentials are invalid", () => {
    cy.fixture("users.json").then((users) => {
      cy.intercept("POST", "**/api/auth/login", {
        statusCode: 401,
        body: { error: "Invalid login or password" },
      }).as("loginFailed");

      cy.loginByUI(users.invalidUser.login, users.invalidUser.password);
      cy.wait("@loginFailed");

      cy.get("#loginResult")
        .should("be.visible")
        .and("not.have.class", "d-none")
        .and("contain.text", "Invalid login or password");

      // Verify user was not logged in
      cy.url().should("not.include", "/dogs");
      cy.window().then((win) => {
        expect(win.localStorage.getItem("user_data")).to.be.null;
      });
    });
  });

  it("should request a password reset and submit the reset code", () => {
    cy.intercept("POST", "**/api/auth/forgot-password", {
      statusCode: 200,
      body: { message: "If an account exists for that email, a password reset code has been sent" },
    }).as("passwordResetRequest");
    cy.intercept("POST", "**/api/auth/reset-password", {
      statusCode: 200,
      body: { message: "Password reset successfully" },
    }).as("passwordReset");

    cy.get("#forgotPasswordButton").click();
    cy.get("#resetEmail").type("adopter@example.test");
    cy.get("#requestPasswordResetButton").click();
    cy.wait("@passwordResetRequest")
      .its("request.body")
      .should("deep.equal", { email: "adopter@example.test" });

    cy.get("#resetCode").type("123456");
    cy.get("#newPassword").type("new-password-123");
    cy.get("#resetPasswordButton").click();
    cy.wait("@passwordReset")
      .its("request.body")
      .should("deep.equal", {
        email: "adopter@example.test",
        code: "123456",
        newPassword: "new-password-123",
      });

    cy.get("#loginName").should("be.visible");
    cy.get("#registerResult")
      .should("be.visible")
      .and("contain.text", "Password reset successfully");
  });

  it("should log in successfully, save the token, and redirect to /dogs", () => {
    cy.fixture("users.json").then((users) => {
      cy.intercept("POST", "**/api/auth/login", {
        statusCode: 200,
        body: {
          token: users.validUser.token,
          user: {
            _id: users.validUser.id,
            shelterName: users.validUser.shelterName,
            login: users.validUser.login,
            role: "shelter",
          },
        },
      }).as("loginSuccess");

      cy.loginByUI(users.validUser.login, users.validUser.password);
      cy.wait("@loginSuccess")
        .its("request.body")
        .should("deep.equal", {
          login: users.validUser.login,
          password: users.validUser.password,
        });

      cy.url().should("include", "/dogs");

      // Verify the session was saved
      cy.window().then((win) => {
        const stored = win.localStorage.getItem("user_data");
        expect(stored).to.not.be.null;
        const parsed = JSON.parse(stored!);
        expect(parsed.token).to.eq(users.validUser.token);
        expect(parsed.id).to.eq(users.validUser.id);
        expect(parsed.shelterName).to.eq(users.validUser.shelterName);
        expect(parsed.role).to.eq("shelter");
      });
      cy.get("#userName").should("contain.text", users.validUser.shelterName);
    });
  });

  it("should toggle between Login and Registration modes cleanly", () => {
    // Switch to Register
    cy.get("#toggleRegisterButton").click();
    cy.get("h2").should("contain.text", "Join MyShiba");
    cy.get("#inner-title").should("contain.text", "Shelter or adopter registration");

    // Account type comes first, and controls which name fields are required
    cy.get("#regRole").should("be.visible").and("have.value", "user");
    cy.get("#regFirstName").should("be.visible").and("have.attr", "required");
    cy.get("#regLastName").should("be.visible").and("have.attr", "required");
    cy.get("#regLoginName").should("be.visible").and("have.attr", "required");
    cy.get("#regEmail")
      .should("be.visible")
      .and("have.attr", "type", "email")
      .and("have.attr", "required");
    cy.get("#regPassword").should("be.visible").and("have.attr", "required");
    cy.get("#registerButton").should("be.visible").and("contain.text", "Create Account");

    cy.get("#regRole").select("shelter");
    cy.get("#regShelterName").should("be.visible").and("have.attr", "required");
    cy.get("#regFirstName").should("not.exist");
    cy.get("#regLastName").should("not.exist");
    cy.get("#regRole").select("user");
    cy.get("#regShelterName").should("not.exist");

    // Switch back to Login
    cy.contains("button", "Log In").click();
    cy.get("h2").should("contain.text", "Account Login");
    cy.get("#loginName").should("be.visible");
    cy.get("#loginButton").should("be.visible");
  });

  it("should register a new user successfully, show confirmation, and auto-redirect", () => {
    cy.fixture("users.json").then((users) => {
      cy.intercept("POST", "**/api/users", {
        statusCode: 201,
        body: {
          message: "Verification code sent",
          email: users.newUser.email,
        },
      }).as("registerSuccess");

      cy.registerByUI(users.newUser);
      cy.wait("@registerSuccess");
      cy.get("@registerSuccess")
        .its("request.body")
        .should("deep.equal", {
          firstName: users.newUser.firstName,
          lastName: users.newUser.lastName,
          login: users.newUser.login,
          email: users.newUser.email,
          password: users.newUser.password,
          role: "user",
        });

      cy.get("#registerResult")
        .should("be.visible")
        .and("contain.text", `We sent a verification code to ${users.newUser.email}`);

      cy.intercept("POST", "**/api/auth/verify-email", {
        statusCode: 200,
        body: {
          token: "new-user-token",
          user: {
            _id: "60c72b2f9b1d8b2bad000999",
            firstName: users.newUser.firstName,
            lastName: users.newUser.lastName,
            login: users.newUser.login,
            role: "user",
          },
        },
      }).as("verifyEmail");
      cy.get("#verificationCode").type("123456");
      cy.contains("button", "Verify email").click();
      cy.wait("@verifyEmail")
        .its("request.body")
        .should("deep.equal", { email: users.newUser.email, code: "123456" });

      cy.get("#registerResult")
        .should("be.visible")
        .and("contain.text", "Email verified! Logging you in...");

      // Wait for the timeout redirection
      cy.url({ timeout: 4000 }).should("include", "/dogs");

      cy.window().then((win) => {
        const stored = win.localStorage.getItem("user_data");
        expect(stored).to.not.be.null;
        const parsed = JSON.parse(stored!);
        expect(parsed.token).to.eq("new-user-token");
        expect(parsed.firstName).to.eq(users.newUser.firstName);
        expect(parsed.lastName).to.eq(users.newUser.lastName);
        expect(parsed.role).to.eq("user");
      });
    });
  });

  it("should submit shelter name instead of adopter names for shelter registration", () => {
    const shelterAccount = {
      role: "shelter" as const,
      shelterName: "Happy Tails Rescue",
      login: "happytails",
      email: "hello@happytails.example",
      password: "Password123!",
    };
    cy.intercept("POST", "**/api/users", {
      statusCode: 201,
      body: { message: "Verification code sent", email: shelterAccount.email },
    }).as("shelterRegistration");

    cy.registerByUI(shelterAccount);
    cy.wait("@shelterRegistration")
      .its("request.body")
      .should("deep.equal", {
        shelterName: shelterAccount.shelterName,
        login: shelterAccount.login,
        email: shelterAccount.email,
        password: shelterAccount.password,
        role: "shelter",
      });
  });

  it("should handle registration error when username already exists", () => {
    cy.intercept("POST", "**/api/users", {
      statusCode: 409,
      body: { error: "A user with that login already exists" },
    }).as("registerConflict");

    cy.registerByUI({
      firstName: "John",
      lastName: "Aedo",
      login: "myshibashelter",
      email: "existing@example.com",
      password: "password123",
    });
    cy.wait("@registerConflict");

    cy.get("#loginResult")
      .should("be.visible")
      .and("contain.text", "A user with that login already exists");

    cy.url().should("not.include", "/dogs");
  });
});
