// Why someone can report a gem, a comment or a photo. The server accepts the same
// values (server/validation.js, REPORT_REASONS); keep the two in step.
export const REPORT_REASONS = {
  spot: [
    { value: 'closed', label: 'It’s closed or has moved' },
    { value: 'misleading', label: 'Wrong or misleading details' },
    { value: 'photo', label: 'Inappropriate photo' },
    { value: 'offensive', label: 'Offensive or hateful' },
    { value: 'spam', label: 'Spam or advertising' },
    { value: 'other', label: 'Something else' },
  ],
  comment: [
    { value: 'harassment', label: 'Harassing someone' },
    { value: 'offensive', label: 'Offensive or hateful' },
    { value: 'spam', label: 'Spam or advertising' },
    { value: 'other', label: 'Something else' },
  ],
  photo: [
    { value: 'offensive', label: 'Offensive or inappropriate' },
    { value: 'notthisplace', label: 'Not a photo of this place' },
    { value: 'spam', label: 'Spam or advertising' },
    { value: 'other', label: 'Something else' },
  ],
}

export const REPORT_DETAILS_MAX = 300

const labels = new Map(
  Object.values(REPORT_REASONS).flat().map((reason) => [reason.value, reason.label]),
)

export function reasonLabel(value) {
  return labels.get(value) ?? value
}
