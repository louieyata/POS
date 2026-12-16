"use strict";

const form = document.querySelector("#inquiry");
const type = form.elements.type;
const product = form.elements.product;
const title = document.querySelector("#contact-title");
const params = new URLSearchParams(window.location.search);
const recipient = (window.catalogueInquiryEmail || "").trim();
const send = document.querySelector("#send");
const copy = document.querySelector("#copy");
const status = document.querySelector("#status");
const draft = document.querySelector("#draft");

function updateTitle() {
  title.textContent =
    type.value === "quote" ? "Request a quotation" : "Contact us";
}

if (params.get("type") === "quote") type.value = "quote";
if (
  Array.from(product.options).some(
    (option) => option.value === params.get("product"),
  )
) {
  product.value = params.get("product");
}
updateTitle();
type.addEventListener("change", updateTitle);

if (recipient) {
  const direct = document.querySelector("#direct-email");
  direct.href = "mailto:" + recipient;
  direct.textContent = recipient;
  document.querySelector("#email-fallback").hidden = false;
  document.querySelector("#delivery").hidden = false;
  send.hidden = false;
} else {
  status.textContent =
    "Email delivery is not configured yet. You can copy your inquiry.";
}
copy.hidden = false;

function compose() {
  const subject =
    type.value === "quote" ? "Request for quotation" : "POS inquiry";
  const selected = product.value
    ? product.selectedOptions[0].textContent
    : "Open to suggestions";
  const body = [
    "Name: " + form.elements.name.value.trim(),
    "Email: " + form.elements.email.value.trim(),
    "Package: " + selected,
    "",
    form.elements.message.value.trim(),
  ].join("\r\n");

  return { subject, body };
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!recipient) return;
  const { subject, body } = compose();
  window.location.href =
    "mailto:" +
    recipient +
    "?subject=" +
    encodeURIComponent(subject) +
    "&body=" +
    encodeURIComponent(body);
});

copy.addEventListener("click", async () => {
  if (!form.reportValidity()) return;
  const { subject, body } = compose();
  const text = subject + "\r\n\r\n" + body;
  try {
    await navigator.clipboard.writeText(text);
    draft.hidden = true;
    status.textContent = "Inquiry copied.";
  } catch {
    draft.value = text;
    draft.hidden = false;
    draft.focus();
    draft.select();
    status.textContent = "Copy the selected inquiry text.";
  }
});
