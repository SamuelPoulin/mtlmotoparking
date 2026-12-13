import { connection } from "next/server";

import { ParkingMap } from "@/src/components/ParkingMap";
import { getParkingSpots } from "@/src/lib/api/parkings";

export default async function MapPage() {
  await connection();
  const parkingSpots = await getParkingSpots();

  return (
    <div className="flex flex-1 min-h-0 flex-col bg-background">
      <ParkingMap parkings={parkingSpots} />
    </div>
  );
}
