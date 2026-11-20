"use client";

import Image from "next/image";

import { EditDialogCard } from "@/components/admin/EditDialogCard";
import {
  PublicationForm,
  usePublicationEditor,
} from "@/components/admin/PublicationEditor";
import { SwitchField } from "@/components/admin/SwitchField";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { Contact } from "@/features/contacts/contract";
import type { ownerContacts } from "@/features/contacts/server";
import { imageAddress, type LibraryImage } from "@/features/media/contract";
import { ImageSelect } from "@/features/media/ImageSelect";

import { contactsAction } from "./actions";

type State = Awaited<ReturnType<typeof ownerContacts>>;

const contactFields = [
  ["name", "Namn"],
  ["email", "E-postadress"],
  ["phone", "Telefonnummer (valfritt)"],
] as const;

function ContactCard({
  contact,
  images,
  disabled,
  onChange,
}: {
  contact: Contact;
  images: LibraryImage[];
  disabled: boolean;
  onChange: (contact: Contact) => void;
}) {
  const purpose = contact.purpose;

  return (
    <EditDialogCard
      title={purpose === "booking" ? "Bokning" : "Konserter"}
      value={contact}
      onChange={onChange}
      disabled={disabled}
      summary={
        <div className="flex items-center gap-3">
          {contact.image && (
            <Image
              unoptimized
              className="size-12 rounded-full object-cover"
              src={imageAddress(contact.image.split("/")[2], true)}
              width={64}
              height={64}
              alt=""
            />
          )}
          <div>
            <p className="font-medium">{contact.name}</p>
            <p className="text-muted-foreground">
              {contact.email}
              {contact.phone && ` · ${contact.phone}`}
            </p>
          </div>
        </div>
      }
    >
      {(editing, setEditing) => (
        <>
          {contactFields.map(([key, label]) => (
            <Field key={key}>
              <FieldLabel htmlFor={`${key}-${purpose}`}>{label}</FieldLabel>
              <Input
                id={`${key}-${purpose}`}
                required={key !== "phone"}
                type={key === "email" ? "email" : "text"}
                value={editing[key]}
                onChange={(event) =>
                  setEditing({ ...editing, [key]: event.target.value })
                }
              />
            </Field>
          ))}
          <ImageSelect
            id={`image-${purpose}`}
            label="Bild ur bildbanken (valfritt)"
            value={editing.image}
            onChange={(image) => setEditing({ ...editing, image })}
            images={images}
            noneLabel="Ingen bild"
            preview
          />
        </>
      )}
    </EditDialogCard>
  );
}

export function ContactsEditor({
  initial,
  images,
}: {
  initial: State;
  images: LibraryImage[];
}) {
  const editor = usePublicationEditor(
    initial,
    "/api/admin/contacts/",
    contactsAction,
  );
  const { draft, setDraft, pending, recovery } = editor;
  const lucia = draft.variant === "lucia";

  return (
    <PublicationForm
      title="Redigera kontakter"
      description="Kontakterna publiceras tillsammans. Bokningsknappen använder kontaktpersonen för bokning."
      editor={editor}
      previewHref="/admin/contacts/preview/"
    >
      <Field>
        <SwitchField
          checked={lucia}
          disabled={pending}
          onCheckedChange={(checked) =>
            setDraft({ ...draft, variant: checked ? "lucia" : "normal" })
          }
        >
          Visa Lucia-varianten
        </SwitchField>
        <FieldDescription>
          {lucia
            ? "Lucia- och julmusiksidan visas för besökare."
            : "Den vanliga boknings- och kontaktsidan visas för besökare."}
        </FieldDescription>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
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
    </PublicationForm>
  );
}
