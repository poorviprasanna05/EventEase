import { connectDB, disconnectDB } from '../config/db.js';
import { Venue } from '../models/Venue.js';

export const COLLEGE_VENUES = Object.freeze([
  // Seminar Halls & Sports Complex
  {
    name: 'TAP Seminar Hall',
    category: 'Seminar Hall',
    building: 'TAP Block',
    capacity: 200,
    amenities: ['Projector', 'Audio System', 'Air Conditioning'],
    isActive: true,
  },
  {
    name: 'ISE Seminar Hall',
    category: 'Seminar Hall',
    building: 'ISE Block',
    capacity: 150,
    amenities: ['Projector', 'Audio System', 'Air Conditioning'],
    isActive: true,
  },
  {
    name: 'Sports Complex',
    category: 'Sports Complex',
    building: 'Campus Sports Arena',
    capacity: 500,
    amenities: ['Indoor Court', 'PA System', 'Seating Gallery'],
    isActive: true,
  },
  {
    name: 'MBA Seminar Hall',
    category: 'Seminar Hall',
    building: 'Management Block',
    capacity: 150,
    amenities: ['Projector', 'Podium', 'Air Conditioning'],
    isActive: true,
  },
  {
    name: 'Mechanical Seminar Hall',
    category: 'Seminar Hall',
    building: 'Mechanical Block',
    capacity: 150,
    amenities: ['Projector', 'Audio System', 'Air Conditioning'],
    isActive: true,
  },
  // Laboratories
  {
    name: 'M315',
    category: 'Laboratory',
    building: 'Main Block - 3rd Floor',
    capacity: 60,
    amenities: ['Workstations', 'Projector', 'High-Speed Wi-Fi'],
    isActive: true,
  },
  {
    name: 'M301',
    category: 'Laboratory',
    building: 'Main Block - 3rd Floor',
    capacity: 60,
    amenities: ['Workstations', 'Projector', 'High-Speed Wi-Fi'],
    isActive: true,
  },
  {
    name: 'M316',
    category: 'Laboratory',
    building: 'Main Block - 3rd Floor',
    capacity: 60,
    amenities: ['Workstations', 'Projector', 'High-Speed Wi-Fi'],
    isActive: true,
  },
  {
    name: 'M312',
    category: 'Laboratory',
    building: 'Main Block - 3rd Floor',
    capacity: 60,
    amenities: ['Workstations', 'Projector', 'High-Speed Wi-Fi'],
    isActive: true,
  },
  // Classrooms
  {
    name: 'M202',
    category: 'Classroom',
    building: 'Main Block - 2nd Floor',
    capacity: 80,
    amenities: ['Smart Board', 'Projector'],
    isActive: true,
  },
  {
    name: 'M201',
    category: 'Classroom',
    building: 'Main Block - 2nd Floor',
    capacity: 80,
    amenities: ['Smart Board', 'Projector'],
    isActive: true,
  },
]);

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Idempotently configures all 11 college venues without duplicating or
 * overwriting existing custom records.
 */
export async function seedCollegeVenues() {
  let createdCount = 0;
  let existingCount = 0;

  for (const venueSpec of COLLEGE_VENUES) {
    const existing = await Venue.findOne({
      name: { $regex: `^${escapeRegex(venueSpec.name)}$`, $options: 'i' },
    });

    if (existing) {
      existingCount += 1;
      continue;
    }

    await Venue.create(venueSpec);
    createdCount += 1;
  }

  return {
    totalConfigured: COLLEGE_VENUES.length,
    createdCount,
    existingCount,
  };
}

const isDirectExecution =
  process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));

if (isDirectExecution) {
  (async () => {
    try {
      await connectDB();
      const summary = await seedCollegeVenues();
      console.log('College venues configured:', summary);
      await disconnectDB();
      process.exit(0);
    } catch (error) {
      console.error('Failed to configure college venues:', error.message);
      await disconnectDB();
      process.exit(1);
    }
  })();
}
