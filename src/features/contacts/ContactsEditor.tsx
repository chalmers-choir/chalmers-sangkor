"use client";

import { useState } from "react";
import { AdminLink } from "@/components/admin/AdminLink";
import {
  PublicationRecovery,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import Image from "next/image";
import { Dialog } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import {
  imageAddress,
  imageChoiceLabel,
  type LibraryImage,
} from "@/features/media/contract";
import type { Contact } from "@/features/contacts/contract";
import type { ownerContacts } from "@/features/contacts/server";
import { contactsAction } from "./actions";

type State = Awaited<ReturnType<typeof ownerContacts>>;

function ContactCard({
  contact,
  images,
  disabled,
  onChange,
}: {
  contact: Contact;
  images: LibraryImage[];
  disabled: boolean;
  onChange: (value: Contact) => void;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(contact);
  const label = contact.purpose === "booking" ? "Bokning" : "Konserter";
  return (
    <section className="concert-summary-card contact-admin-card">
      <div className="concert-summary-heading">
        <h2>{label}</h2>
        <Dialog.Root
          open={open}
          onOpenChange={(next) => {
            if (next) setEditing(contact);
            setOpen(next);
          }}
        >
          <Dialog.Trigger
            className="concert-edit-trigger"
            disabled={disabled}
            aria-label={`Redigera ${label}`}
          >
            Redigera
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Backdrop className="concert-dialog-backdrop" />
            <Dialog.Popup className="concert-dialog concert-edit-dialog">
              <div className="concert-dialog-heading">
                <Dialog.Title>Redigera {label}</Dialog.Title>
                <Dialog.Close
                  className="concert-dialog-close"
                  aria-label="Stäng"
                >
                  <X aria-hidden="true" />
                </Dialog.Close>
              </div>
              <form
                className="admin-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  onChange(editing);
                  setOpen(false);
                }}
              >
                {(
                  [
                    ["name", "Namn"],
                    ["email", "E-postadress"],
                    ["phone", "Telefonnummer (valfritt)"],
                  ] as const
                ).map(([key, text]) => (
                  <div key={key}>
                    <label htmlFor={`${key}-${contact.purpose}`}>{text}</label>
                    <input
                      id={`${key}-${contact.purpose}`}
                      required={key !== "phone"}
                      type={key === "email" ? "email" : "text"}
                      value={editing[key]}
                      onChange={(event) =>
                        setEditing({ ...editing, [key]: event.target.value })
                      }
                    />
                  </div>
                ))}
                <div>
                  <label htmlFor={`image-${contact.purpose}`}>
                    Bild ur bildbanken (valfritt)
                  </label>
                  <select
                    id={`image-${contact.purpose}`}
                    value={editing.image}
                    onChange={(event) =>
                      setEditing({ ...editing, image: event.target.value })
                    }
                  >
                    <option value="">Ingen bild</option>
                    {images
                      .filter((image) => !image.deletionPending)
                      .map((image) => (
                        <option key={image.id} value={imageAddress(image.id)}>
                          {imageChoiceLabel(image)}
                        </option>
                      ))}
                  </select>
                  {editing.image && (
                    <Image
                      unoptimized
                      className="concert-image-preview"
                      src={editing.image.replace(
                        "/media/",
                        "/api/admin/media/",
                      )}
                      alt=""
                      width={800}
                      height={400}
                    />
                  )}
                </div>
                <div className="editor-actions">
                  <button className="admin-button" type="submit">
                    Klar
                  </button>
                  <Dialog.Close className="admin-button admin-secondary">
                    Avbryt
                  </Dialog.Close>
                </div>
              </form>
            </Dialog.Popup>
          </Dialog.Portal>
        </Dialog.Root>
      </div>
      <div className="contact-admin-summary">
        {contact.image && (
          <Image
            unoptimized
            src={imageAddress(contact.image.split("/")[2], true)}
            width={64}
            height={64}
            alt=""
          />
        )}
        <div>
          <strong>{contact.name}</strong>
          <p>
            {contact.email}
            {contact.phone && ` · ${contact.phone}`}
          </p>
        </div>
      </div>
    </section>
  );
}

export function ContactsEditor({
  initial,
  images,
}: {
  initial: State;
  images: LibraryImage[];
}) {
  const publication = usePublicationEditor(
    initial,
    "/api/admin/contacts/",
    contactsAction,
  );
  const {
    state,
    draft,
    setDraft,
    recovery,
    pending,
    writesPaused,
    dirty,
    unpublished,
    message,
    error,
    runPublicationAction,
  } = publication;
  return (
    <section className="admin-panel">
      <div className="faq-panel-top">
        {" "}
        <AdminLink href="/admin/">← Administration</AdminLink>
        <div className="faq-status-tags" aria-live="polite">
          <span className={dirty ? "faq-tag-warning" : "faq-tag-success"}>
            {dirty ? "Osparade ändringar" : "Utkast sparat"}
          </span>
          <span
            className={
              state.current && !unpublished
                ? "faq-tag-success"
                : "faq-tag-warning"
            }
          >
            {!state.current
              ? "Inte publicerad"
              : unpublished
                ? "Opublicerade ändringar"
                : "Publicerad"}
          </span>
        </div>
      </div>
      <h1>Redigera kontakter</h1>
      <p className="admin-help">
        Välj vilken version av kontaktsidan som ska visas. Kontakterna
        publiceras tillsammans och bokningsknappen använder kontaktpersonen för
        bokning.
      </p>
      {recovery?.kind !== "reload" && state.refreshPending && (
        <p role="status">
          Publiceringen är sparad. Uppdatering av publika sidor väntar.
        </p>
      )}
      <form
        className="admin-form"
        onSubmit={(e) => {
          e.preventDefault();
          runPublicationAction("save");
        }}
      >
        <label className="admin-switch">
          <input
            type="checkbox"
            role="switch"
            checked={draft.variant === "lucia"}
            disabled={pending}
            onChange={(event) =>
              setDraft({
                ...draft,
                variant: event.target.checked ? "lucia" : "normal",
              })
            }
          />
          Visa Lucia-varianten
        </label>
        <p className="admin-help">
          {draft.variant === "lucia"
            ? "Lucia- och julmusiksidan visas för besökare."
            : "Den vanliga boknings- och kontaktsidan visas för besökare."}
        </p>
        <div className="contact-admin-grid">
          {draft.contacts.map((contact, index) => (
            <ContactCard
              key={contact.purpose}
              contact={contact}
              images={images}
              disabled={pending && recovery?.kind === "reload"}
              onChange={(value) =>
                setDraft({
                  ...draft,
                  contacts: draft.contacts.map((item, i) =>
                    i === index ? value : item,
                  ),
                })
              }
            />
          ))}
        </div>
        <PublicationRecovery {...publication} />
        {error && (
          <p role="alert">
            {error} <a href="/admin/contacts/">Läs in senaste versionen</a>
          </p>
        )}
        {message && <p role="status">{message}</p>}
        <div className="editor-actions">
          <button
            className="admin-button"
            disabled={writesPaused}
            type="submit"
          >
            Spara utkast
          </button>
          <AdminLink
            className="admin-button admin-secondary"
            href="/admin/contacts/preview/"
            prefetch={false}
            target="_blank"
          >
            Förhandsvisa sparat utkast
          </AdminLink>
          <button
            className="admin-button"
            type="button"
            disabled={
              writesPaused || dirty || !unpublished || state.refreshPending
            }
            onClick={() => runPublicationAction("publish")}
          >
            Publicera
          </button>
          {recovery?.kind !== "reload" && state.refreshPending && (
            <button
              className="admin-button"
              type="button"
              disabled={writesPaused}
              onClick={() => runPublicationAction("refresh")}
            >
              Försök uppdatera publika sidor igen
            </button>
          )}
        </div>
      </form>
      <AdminLink href="/kontakta-oss/">Visa publicerade kontakter →</AdminLink>
    </section>
  );
}
