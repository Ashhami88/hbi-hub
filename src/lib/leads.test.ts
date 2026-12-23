import { describe, expect, test } from "vitest";
import {
  guessRenter,
  hasLeadSecret,
  isAllowedSender,
  readHemlaneLead,
  readInbound,
} from "./leads";

// Fake data only.
const SECRET = "test-secret-that-is-long-enough-123";

describe("shared secret", () => {
  test("Bearer and Basic both work with the right secret", () => {
    expect(hasLeadSecret(`Bearer ${SECRET}`, SECRET)).toBe(true);
    const basic = Buffer.from(`leads:${SECRET}`).toString("base64");
    expect(hasLeadSecret(`Basic ${basic}`, SECRET)).toBe(true);
  });
  test("wrong, missing or short secrets are refused", () => {
    expect(hasLeadSecret("Bearer nope", SECRET)).toBe(false);
    expect(hasLeadSecret(null, SECRET)).toBe(false);
    expect(hasLeadSecret(`Bearer ${SECRET}`, undefined)).toBe(false);
    expect(hasLeadSecret("Bearer short", "short")).toBe(false);
  });
});

describe("allowed senders", () => {
  test("Hemlane's domain and its subdomains pass; look-alikes do not", () => {
    const allowed = ["hemlane.com"];
    expect(isAllowedSender("Hemlane <notify@hemlane.com>", allowed)).toBe(true);
    expect(isAllowedSender("leads@mail.hemlane.com", allowed)).toBe(true);
    expect(isAllowedSender("x@nothemlane.com", allowed)).toBe(false);
    expect(isAllowedSender("x@hemlane.com.evil.test", allowed)).toBe(false);
    expect(isAllowedSender("not an address", allowed)).toBe(false);
  });
  test("a full address on the list only allows that address", () => {
    expect(isAllowedSender("a@example.com", ["a@example.com"])).toBe(true);
    expect(isAllowedSender("b@example.com", ["a@example.com"])).toBe(false);
  });
});

describe("reading the email", () => {
  test("Postmark's shape is read", () => {
    const e = readInbound({
      FromFull: { Email: "notify@hemlane.com" },
      Subject: "New inquiry for 100 Sample St, Unit 2",
      TextBody: "Name: Pat Example\nPhone: (410) 555-0100\nEmail: pat@example.com",
      MessageID: "abc-123",
      Date: "Thu, 17 Dec 2026 10:00:00 -0500",
    });
    expect(e).toMatchObject({
      messageId: "abc-123",
      from: "notify@hemlane.com",
      receivedAt: "2026-12-17T15:00:00.000Z",
    });
  });
  test("no id: the same email always gets the same id, so repeats match", () => {
    const body = { from: "notify@hemlane.com", subject: "Hi", text: "Hello" };
    expect(readInbound(body)!.messageId).toBe(readInbound(body)!.messageId);
  });
  test("junk is refused", () => {
    expect(readInbound(null)).toBeNull();
    expect(readInbound({ subject: "no sender" })).toBeNull();
  });
});

describe("guessing the renter", () => {
  test("labelled lines are picked up", () => {
    expect(
      guessRenter(
        "New inquiry for 100 Sample St, Unit 2",
        "Name: Pat Example\nPhone: (410) 555-0100\nEmail: pat@example.com\nMessage: Is it available?",
      ),
    ).toEqual({
      name: "Pat Example",
      phone: "(410) 555-0100",
      email: "pat@example.com",
      listing: "100 Sample St, Unit 2",
    });
  });
  test("Hemlane's and HBI's own addresses are never taken as the renter's", () => {
    const r = guessRenter(
      "",
      "From: Hemlane <notify@hemlane.com>\nReply to team@hbi.test or renter2@example.com",
      ["hbi.test"],
    );
    expect(r.name).toBeNull();
    expect(r.email).toBe("renter2@example.com");
  });
});

// Same HTML shape as Hemlane's real emails, with made-up renters.
const attr = (cls: string, label: string, value: string) =>
  `<div class="attr ${cls}" style="padding: 0.5em 1em;">\r\n <label style="display: block;"><b>${label}</b></label>\r\n \r\n   ${value}\r\n \r\n</div>`;
const shell = (inner: string) =>
  `<!DOCTYPE html><html><head><style type="text/css">/* Styles */ .x { color: #333; }</style></head><body><table><tbody><tr><td><!-- note --><a href="https://email.example/x"><img src="x.png"/></a></td></tr><tr><td class="contentCell">${inner}</td></tr></tbody></table></body></html>`;
const inquiry = (comment?: string) =>
  shell(
    `<p>You have a new inquiry interested in your rental!</p><style>.attr { padding: 0 }</style><div class="lead-detail">${attr("from", "Name", "Pat Example")}${attr("phone", "Phone", "4105550100")}${attr("email", "Email", "Pat@example.com")}${comment ? attr("comments", "Comments", comment) : ""}</div><div><a class="orange-button" href="#">Respond to \r\n Pat Example\r\n</a></div><div class="lead-detail">${attr("property", "Property", "100 Sample Street, Unit 2")}${attr("lead-from", "Source", "Zillow")}</div><p><sub><a href="#">View Public Listing Link</a></sub></p>`,
  );
const rentalMessage = (body: string) =>
  shell(
    `<p>\r\n \r\n Pat Example sent a message about 100 Sample Street, Unit 2:\r\n \r\n<br/>\r\n<br/>\r\n</p>\r\n<blockquote style="margin: 0">${body}</blockquote><br/><table><tbody><tr><td><a href="#">View and Respond →</a></td></tr></tbody></table><a href="#">Available Rental: 100 Sample Street, Unit 2 | $1250 per month</a>`,
  );
const read = (Subject: string, HtmlBody: string) => {
  const e = readInbound({ From: "donotreply@hemlane.com", Subject, HtmlBody, MessageID: "m1" })!;
  return readHemlaneLead(e.subject, e.text);
};

describe("Hemlane's two lead emails", () => {
  const subject = "New inquiry for 100 Sample Street, Unit 2";
  const renter = {
    name: "Pat Example", phone: "4105550100", email: "pat@example.com",
    listing: "100 Sample Street, Unit 2",
  };
  test("a new inquiry gives the renter's details and comment", () => {
    expect(read(subject, inquiry("&#34;Is it open? Me &amp; my dog&#34;"))).toEqual({
      ...renter, message: "Is it open? Me & my dog",
    });
  });
  test("an inquiry with no comment still has the details", () => {
    expect(read(subject, inquiry())).toEqual({ ...renter, message: "" });
  });
  test("labels typed inside a comment do not replace the real details", () => {
    expect(read(subject, inquiry("Hi<br/>Phone<br/>999"))).toEqual({
      ...renter, message: "Hi\nPhone\n999",
    });
  });
  test("a rental message gives the name and only the renter's words", () => {
    expect(
      read("Rental Message from 100 Sample Street, Unit 2", rentalMessage("I\u2019m free today &amp; tomorrow")),
    ).toEqual({
      name: "Pat Example", phone: null, email: null,
      listing: "100 Sample Street, Unit 2", message: "I\u2019m free today & tomorrow",
    });
  });
  test("other Hemlane emails are ignored", () => {
    for (const other of [
      "Property Listings Update", "Important: Scheduled Property Showings",
      "Payments & Financials (Weekly)", "Your team has 2 tasks to do this week",
      "Hemlane Subscription Payment Processed",
    ])
      expect(read(other, inquiry())).toBeNull();
  });
  test("a changed layout keeps the whole email", () => {
    const r = read(subject, "<p>Brand new design from Hemlane</p>");
    expect(r?.message).toContain("Brand new design");
    expect(r?.listing).toBe("100 Sample Street, Unit 2");
  });
});

describe("CloudMailin's shape", () => {
  const mail = (headers: Record<string, unknown>, extra = {}) => ({
    headers: {
      from: "Hemlane <donotreply@hemlane.com>",
      subject: "New inquiry for 100 Sample Street, Unit 2",
      date: "Thu, 17 Dec 2026 10:00:00 -0500",
      message_id: "<abc@hemlane.test>",
      ...headers,
    },
    // After Gmail forwards it, the envelope names the inbox, not Hemlane.
    envelope: { from: "inbox@example.com", to: "leads@example.com" },
    plain: "", html: inquiry("Is it open?"), attachments: [], ...extra,
  });
  test("Hemlane's email is read from the headers and html", () => {
    const e = readInbound(mail({}))!;
    expect(e).toMatchObject({ messageId: "<abc@hemlane.test>", receivedAt: "2026-12-17T15:00:00.000Z" });
    expect(isAllowedSender(e.from, ["hemlane.com"])).toBe(true);
    expect(readHemlaneLead(e.subject, e.text)).toMatchObject({ name: "Pat Example", message: "Is it open?" });
  });
  test("plain text is used when there is no html, and repeated headers use the first", () => {
    const e = readInbound(mail({ subject: ["First", "Second"] }, { html: "", plain: "Hello" }))!;
    expect(e).toMatchObject({ subject: "First", text: "Hello" });
  });
  test("another sender is not allowed, whatever the envelope says", () => {
    const e = readInbound(mail({ from: "x@example.com" }, { envelope: { from: "donotreply@hemlane.com" } }))!;
    expect(isAllowedSender(e.from, ["hemlane.com"])).toBe(false);
  });
});
