export function adaptRapidApiToHotelItem(
  payload: any,
  itemId: string,
  scheduledTime: string,
  selectedIndex: number = 0, // 🌟 Add index control! Defaults to 0 if not specified
  checkInDate: string,
  checkOutDate: string,
  numberOfNights: number = 1, // 🌟 Pass down the trip length constraint (Defaults safely to 1)
): any {
  // Structural Guard: If the API response is empty or invalid, fail safely with a null fallback
  console.log(
    "🏨 [Debug Adapter] Analyzing inner array structure properties...",
  );

  const properties = payload?.properties ?? [];
  const prop = properties[selectedIndex] || properties[0];

  if (!prop) return null;

  const addressParts = [prop.street, prop.neighborhood, prop.city]
    .filter(Boolean)
    .join(", ");

  const extractedTotal = Number(prop.extracted_price) || 0;
  const extractedNightly =
    Number(prop.extracted_nightly_price) ||
    (numberOfNights > 0
      ? Math.round(extractedTotal / numberOfNights)
      : extractedTotal);

  // 5. Map directly to your upgraded, primitive database layout contracts aka my HotelItemSchema!
  return {
    id: itemId,
    type: "accommodation" as const,
    time: scheduledTime,
    title: prop.title,
    cost: extractedTotal,
    location: {
      lat: prop.gps_coordinates?.latitude ?? null,
      lng: prop.gps_coordinates?.longitude ?? null,
      address: addressParts || prop.city || "Destination Hotel",
    },
    bookingUrl: prop.link || null,
    source: "API_HYDRATED" as const,
    reviewCount: prop.reviews ?? null,
    reviewScore: prop.rating ?? null,
    reviewScoreWord: prop.rating_word ?? null,
    propertyClass: prop.hotel_class ?? null,
    photoUrl: prop.thumbnail_hd || prop.thumbnail || null,
    pricePerNight: extractedNightly,
    checkInDate,
    checkOutDate,
    checkIn: "03:00 PM",
    checkOut: "11:00 AM",
    nights: numberOfNights,
  };
}
