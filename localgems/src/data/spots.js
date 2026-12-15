// Spot shape (now stored in MongoDB, see server/routes/spots.js):
// { id, name, neighbourhood, vibe, emoji, description, imageUrl, isFeatured, isFavourite }
// imageUrl is either an outside link (seeded gems) or /api/images/<id> for an uploaded photo.

export const VIBES = ["chill", "foodie", "hidden", "outdoor", "cultural"];
