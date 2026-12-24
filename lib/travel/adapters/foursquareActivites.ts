// @/lib/travel/adapters/foursquareActivities.ts

export function adaptFoursquareToActivityItem(
  detailedProfile: any,
  itemId: string,
  scheduledTime: string,
  fallbackCategory: string = "Sightseeing",
  passengerCount: number = 1, // 🚀 Captures group metrics
): any {
  // 🛡️ Structural Gate: Validate that the detailed object contains its tracking ID
  if (!detailedProfile || !detailedProfile.fsq_place_id) {
    console.warn(
      "⚠️ [Debug Adapter] detailedProfile payload is empty or missing a valid fsq_place_id.",
    );
    return null;
  }

  console.log(
    `🏨 [Debug Adapter] Successfully resolved entry title key: "${detailedProfile.name || "undefined"}"`,
  );

  // 🖼️ The Photo Construction Formula (prefix + size box modifier + suffix)
  const primaryPhoto =
    detailedProfile.photos && detailedProfile.photos.length > 0
      ? detailedProfile.photos[0] // Isolate index 0 flatly out of the detailed photos gallery
      : null;

  const computedPhotoUrl = primaryPhoto
    ? `${primaryPhoto.prefix}500x400${primaryPhoto.suffix}` // Generates standard, crisp image CDN link!
    : null;

  // 🚀 GROUP FINANCIAL MATH: Multiply per-person cost baseline by total passenger count!
  const priceTier = Number(detailedProfile.price) || 1;
  const calculatedCostPerPerson = priceTier * 25;
  const totalGroupCost = calculatedCostPerPerson * Math.max(passengerCount, 1);

  // 🚀 Commit properties matching your database primitive schemas exactly!
  return {
    id: itemId,
    type: "activity" as const,
    time: scheduledTime,
    title: detailedProfile.name || "Premium Local Experience",
    cost: totalGroupCost,
    location: {
      lat: Number(detailedProfile.latitude) || null, // Unpacks from the detailed geocodes object layout
      lng: Number(detailedProfile.longitude) || null,
      address: detailedProfile.location?.address || "Local Destination Venue",
    },
    bookingUrl: detailedProfile.website || null, // Leverage Foursquare's live site link!
    source: "API_HYDRATED" as const,

    // Extended UI metadata metrics matching ActivityItemSchema
    query: detailedProfile.name || "",
    duration: "2 Hours",
    category: detailedProfile.categories?.[0]?.name || fallbackCategory,
    rating: detailedProfile.rating ? Number(detailedProfile.rating) : null,
    photoUrl: computedPhotoUrl,
  };
}
