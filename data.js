/* ==========================================================
   Sample notes shown the first time the site is opened.
   Dates are "days ago" so the board always looks fresh.
   ========================================================== */
window.UNIFIND_SEED = function (ownerId) {
  const dayMs = 24 * 60 * 60 * 1000;

  // Returns a yyyy-mm-dd string for "n days ago" (local time)
  function daysAgo(n) {
    const d = new Date(Date.now() - n * dayMs);
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  const list = [
    { type: "lost", category: "electronics", title: "Black earbuds case",
      description: "Lost the charging case with a small blue sticker on the lid. Probably left it near the group study tables.",
      location: "Library, 2nd floor", ago: 1, ownerName: "Riya", email: "riya.demo@example.com" },

    { type: "found", category: "accessories", title: "Blue steel water bottle",
      description: "Found after the evening match. It has a dent near the bottom and a football sticker. Tell me what is written on the cap.",
      location: "Sports complex", ago: 2, ownerName: "Karan", email: "karan.demo@example.com", phone: "+91 90000 00001" },

    { type: "borrow", category: "electronics", title: "Scientific calculator for Friday",
      description: "My calculator stopped working before the maths quiz. Need an fx-991 or similar for one hour. Will return it the same day.",
      location: "Block B, ground floor", ago: 0, ownerName: "Aman", email: "aman.demo@example.com" },

    { type: "offer", category: "essentials", title: "Spare umbrella, free to borrow",
      description: "I have two umbrellas in my room. Happy to lend one for the monsoon week. Just bring it back when the rain stops.",
      location: "Hostel A common room", ago: 3, ownerName: "Sneha", email: "sneha.demo@example.com", mine: true },

    { type: "study", category: "books", title: "Data Structures handwritten notes",
      description: "Neat notes from arrays to graphs with solved examples. I can share a scanned PDF or lend the notebook.",
      location: "Library, reading hall", ago: 4, ownerName: "Dev", email: "dev.demo@example.com" },

    { type: "study", category: "study", title: "Web Development past papers",
      description: "Question papers from the last three years, plus a short list of topics that keep repeating. Sharing as PDFs over email.",
      location: "Online, by email", ago: 2, ownerName: "Ishita", email: "ishita.demo@example.com" },

    { type: "lost", category: "other", title: "Keys with a red tag",
      description: "Bunch of three keys on a ring with a red cloth tag. Dropped somewhere between the parking lot and Block C.",
      location: "Parking near Block C", ago: 5, ownerName: "Mohit", email: "mohit.demo@example.com" },

    { type: "found", category: "accessories", title: "Brown ID card holder",
      description: "Handed the card back to its owner on the same evening. Leaving this note up so nobody else has to search for it.",
      location: "Canteen", ago: 6, ownerName: "Tanvi", email: "tanvi.demo@example.com", resolved: true },

    { type: "borrow", category: "electronics", title: "HDMI cable for a presentation",
      description: "Our group presents on Monday and the seminar room has no cable. Need one for a day, we will collect and return it.",
      location: "Block A, Room 204", ago: 1, ownerName: "Group 7", email: "group7.demo@example.com" },

    { type: "offer", category: "books", title: "Engineering Maths textbook, 2nd sem",
      description: "Finished the course and do not need it anymore. Clean copy with a few pencil notes. First come, first served.",
      location: "Block C, canteen side", ago: 7, ownerName: "Arjun", email: "arjun.demo@example.com" },

    { type: "lost", category: "accessories", title: "Grey zip hoodie",
      description: "Left it on a chair after the fest rehearsal. Size M with a small tear on the left cuff.",
      location: "Auditorium", ago: 3, ownerName: "Neha", email: "neha.demo@example.com" },

    { type: "offer", category: "study", title: "Drawing board and T-square",
      description: "Used for one semester of Engineering Graphics. Can lend or give away for free, whichever suits you.",
      location: "Hostel B gate", ago: 8, ownerName: "Rahul", email: "rahul.demo@example.com", phone: "+91 90000 00002" }
  ];

  return list.map(function (item, i) {
    return {
      id: "seed-" + (i + 1),
      type: item.type,
      category: item.category,
      title: item.title,
      description: item.description,
      location: item.location,
      date: daysAgo(item.ago),
      ownerName: item.ownerName,
      email: item.email,
      phone: item.phone || "",
      photo: null,
      resolved: !!item.resolved,
      // One sample note belongs to the visitor so owner controls can be demoed.
      ownerId: item.mine ? ownerId : "seed",
      createdAt: Date.now() - item.ago * dayMs - i * 1000
    };
  });
};
