import Database from 'better-sqlite3';
import path from 'path';
import bcrypt from 'bcryptjs';

const dbPath = path.resolve(process.cwd(), 'library.db');

// Preserve database connection in development to avoid lock errors during Next.js Hot Module Replacement (HMR)
const globalForDb = global as unknown as { db: Database.Database };

export const db = globalForDb.db || new Database(dbPath);

if (process.env.NODE_ENV !== 'production') {
  globalForDb.db = db;
}

// Enable foreign keys
db.pragma('foreign_keys = ON');

// Create tables in order of dependency
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT DEFAULT 'librarian'
  );

  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    isbn TEXT UNIQUE NOT NULL,
    category TEXT NOT NULL,
    total_copies INTEGER NOT NULL DEFAULT 1,
    available_copies INTEGER NOT NULL DEFAULT 1,
    description TEXT,
    cover_url TEXT
  );

  CREATE TABLE IF NOT EXISTS members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    phone TEXT,
    address TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL,
    member_id INTEGER NOT NULL,
    issue_date DATE NOT NULL,
    due_date DATE NOT NULL,
    return_date DATE,
    fine_amount REAL DEFAULT 0.0,
    fine_paid BOOLEAN DEFAULT 0,
    FOREIGN KEY(book_id) REFERENCES books(id) ON DELETE CASCADE,
    FOREIGN KEY(member_id) REFERENCES members(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL,
    member_id INTEGER NOT NULL,
    reservation_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status TEXT DEFAULT 'pending', -- 'pending', 'fulfilled', 'cancelled'
    FOREIGN KEY(book_id) REFERENCES books(id) ON DELETE CASCADE,
    FOREIGN KEY(member_id) REFERENCES members(id) ON DELETE CASCADE
  );
`);

// Auto-seed function to pre-populate database for demonstration
function seedDatabase() {
  // Check if seed has already run (by checking if users exist)
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userCount.count > 0) {
    return; // Already seeded
  }

  console.log('Seeding library database...');

  // 1. Seed Librarian User
  const adminPasswordHash = bcrypt.hashSync('admin123', 10);
  db.prepare('INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)').run(
    'admin',
    adminPasswordHash,
    'librarian'
  );

  // 2. Seed Members
  const seedMembers = [
    { name: 'Sarah Connor', email: 'sarah@resistance.org', phone: '555-0199', address: 'Los Angeles, CA' },
    { name: 'John Doe', email: 'john.doe@email.com', phone: '555-1234', address: '123 Main St, Seattle' },
    { name: 'Alice Smith', email: 'alice.s@example.com', phone: '555-5678', address: '456 Oak Ave, Portland' },
    { name: 'Bob Johnson', email: 'bob.j@example.com', phone: '555-8765', address: '789 Pine Rd, Seattle' },
    { name: 'Elena Gilbert', email: 'elena@mysticfalls.net', phone: '555-0211', address: 'Mystic Falls, VA' }
  ];

  const insertMember = db.prepare('INSERT INTO members (name, email, phone, address) VALUES (?, ?, ?, ?)');
  seedMembers.forEach(m => insertMember.run(m.name, m.email, m.phone, m.address));

  // 3. Seed Books
  const seedBooks = [
    {
      title: 'The Great Gatsby',
      author: 'F. Scott Fitzgerald',
      isbn: '9780743273565',
      category: 'Fiction',
      total: 3,
      available: 2,
      desc: 'A story of the wealthy Jay Gatsby and his love for the beautiful Daisy Buchanan.',
      cover: 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=400&q=80'
    },
    {
      title: 'To Kill a Mockingbird',
      author: 'Harper Lee',
      isbn: '9780446310789',
      category: 'Fiction',
      total: 2,
      available: 2,
      desc: 'The story of lawyer Atticus Finch defending a black man charged with the rape of a white girl.',
      cover: 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=400&q=80'
    },
    {
      title: 'A Brief History of Time',
      author: 'Stephen Hawking',
      isbn: '9780553380163',
      category: 'Science',
      total: 2,
      available: 1,
      desc: 'An landmark book on cosmology explaining topics like big bang, black holes, and light cones.',
      cover: 'https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=400&q=80'
    },
    {
      title: 'Clean Code',
      author: 'Robert C. Martin',
      isbn: '9780132350884',
      category: 'Technology',
      total: 4,
      available: 2,
      desc: 'A handbook of agile software craftsmanship that guides developers in writing clean, readable code.',
      cover: 'https://images.unsplash.com/photo-1512820790803-83ca734da794?w=400&q=80'
    },
    {
      title: 'The Hobbit',
      author: 'J.R.R. Tolkien',
      isbn: '9780345339683',
      category: 'Fantasy',
      total: 3,
      available: 3,
      desc: 'The adventure of Bilbo Baggins as he journeys to reclaim a dragon-guarded treasure.',
      cover: 'https://images.unsplash.com/photo-1618666012174-83b441c0bc76?w=400&q=80'
    }
  ];

  const insertBook = db.prepare(
    'INSERT INTO books (title, author, isbn, category, total_copies, available_copies, description, cover_url) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  seedBooks.forEach(b => insertBook.run(b.title, b.author, b.isbn, b.category, b.total, b.available, b.desc, b.cover));

  // 4. Seed Transactions
  // Let's create an active checkout, an overdue checkout, and a returned transaction.
  const today = new Date();
  const formatSqlDate = (date: Date) => date.toISOString().split('T')[0];

  // Helper for dates relative to today
  const getRelativeDate = (days: number) => {
    const d = new Date();
    d.setDate(today.getDate() + days);
    return formatSqlDate(d);
  };

  const insertTransaction = db.prepare(
    'INSERT INTO transactions (book_id, member_id, issue_date, due_date, return_date, fine_amount, fine_paid) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );

  // Active Transaction 1: Issued 5 days ago, due in 9 days. (Not overdue)
  // Book ID 1 (Gatsby), Member ID 1 (Sarah)
  insertTransaction.run(1, 1, getRelativeDate(-5), getRelativeDate(9), null, 0.0, 0);

  // Overdue Transaction 2: Issued 20 days ago, due 6 days ago. (Overdue, fine = $6.00)
  // Book ID 3 (Brief History), Member ID 2 (John Doe)
  insertTransaction.run(3, 2, getRelativeDate(-20), getRelativeDate(-6), null, 0.0, 0);

  // Active Transaction 3: Issued 10 days ago, due in 4 days.
  // Book ID 4 (Clean Code), Member ID 3 (Alice Smith)
  insertTransaction.run(4, 3, getRelativeDate(-10), getRelativeDate(4), null, 0.0, 0);

  // Overdue Transaction 4: Issued 25 days ago, due 11 days ago.
  // Book ID 4 (Clean Code), Member ID 4 (Bob Johnson)
  insertTransaction.run(4, 4, getRelativeDate(-25), getRelativeDate(-11), null, 0.0, 0);

  // Returned Transaction 5: Returned on time.
  // Book ID 1 (Gatsby), Member ID 5 (Elena Gilbert)
  insertTransaction.run(1, 5, getRelativeDate(-12), getRelativeDate(2), getRelativeDate(-1), 0.0, 0);

  // 5. Seed Reservations
  // Let's reserve Book ID 3 (Brief History) since it's checked out.
  db.prepare('INSERT INTO reservations (book_id, member_id, status) VALUES (?, ?, ?)').run(
    3,
    5, // Elena Gilbert
    'pending'
  );

  console.log('Library database seeded successfully!');
}

// Run seeding
try {
  seedDatabase();
} catch (err) {
  console.error('Failed to seed database:', err);
}
