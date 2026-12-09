import { brand } from "@shared/brand.config";

const { contact, address } = brand;

export const telHref = () => `tel:${contact.phoneE164}`;
export const mailHref = (subject?: string, body?: string) => {
  const q = new URLSearchParams();
  if (subject) q.set("subject", subject);
  if (body) q.set("body", body);
  const qs = q.toString().replace(/\+/g, "%20");
  return `mailto:${contact.email}${qs ? `?${qs}` : ""}`;
};
export const smsHref = (body?: string) =>
  `sms:${contact.smsE164}${body ? `?&body=${encodeURIComponent(body)}` : ""}`;
export const waHref = (text?: string) =>
  `https://wa.me/${contact.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
export const mapHref = () => address.mapUrl;
export const addressLine = () =>
  `${address.street}${address.suite ? `, ${address.suite}` : ""}, ${address.city}, ${address.state} ${address.zip}`;
