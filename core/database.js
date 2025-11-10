// Database abstraction layer (File-based and MongoDB support)
const fs = require('fs');
const path = require('path');

class Database {
  constructor(options = {}) {
    this.type = options.type || 'file'; // 'file' or 'mongo'
    this.dataDir = options.dataDir || './data';
    this.collections = new Map();

    // Ensure data directory exists
    if (this.type === 'file' && !fs.existsSync(this.dataDir)) {
      fs.mkdirSync(this.dataDir, { recursive: true });
    }
  }

  // Get collection
  collection(name) {
    if (!this.collections.has(name)) {
      this.collections.set(name, new Collection(name, this));
    }
    return this.collections.get(name);
  }

  // Connect (for MongoDB support)
  async connect(connectionString) {
    if (this.type === 'mongo') {
      // MongoDB connection would go here
      console.log('MongoDB connection not implemented in minimal version');
    }
  }
}

// this is a simple file-based collection implementation
// that does this: ⬇️
/**
 * - Stores each collection as a JSON file in the data directory.
 * - Each document has a unique _id field.
 * - Supports basic CRUD operations: insert, find, update, delete.
 * - Loads data from file on initialization and saves on changes.
 * - Provides a simple API for interacting with the data.
 */

class Collection {
  constructor(name, database) {
    this.name = name;
    this.database = database;
    this.filePath = path.join(database.dataDir, `${name}.json`);
    this.data = this._loadData();
  }

  _loadData() {
    try {
      if (fs.existsSync(this.filePath)) {
        const content = fs.readFileSync(this.filePath, 'utf8');
        return JSON.parse(content);
      }
    } catch (error) {
      console.error(`Error loading collection ${this.name}:`, error);
    }
    return [];
  }

  _saveData() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2));
    } catch (error) {
      console.error(`Error saving collection ${this.name}:`, error);
    }
  }

  _generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  // Insert document
  insert(doc) {
    if (!doc._id) {
      doc._id = this._generateId();
    }
    doc._created = new Date().toISOString();
    doc._updated = new Date().toISOString();

    this.data.push(doc);
    this._saveData();
    return doc;
  }

  // Insert multiple documents
  insertMany(docs) {
    const results = docs.map((doc) => this.insert(doc));
    return results;
  }

  // Find documents
  find(query = {}) {
    return this.data.filter((doc) => this._matchQuery(doc, query));
  }

  // Find one document
  findOne(query = {}) {
    return this.data.find((doc) => this._matchQuery(doc, query));
  }

  // Find by ID
  findById(id) {
    return this.data.find((doc) => doc._id === id);
  }

  // Update document
  update(query, update) {
    const docs = this.find(query);
    let modified = 0;

    docs.forEach((doc) => {
      Object.assign(doc, update);
      doc._updated = new Date().toISOString();
      modified++;
    });

    if (modified > 0) {
      this._saveData();
    }

    return { modified };
  }

  // Update by ID
  updateById(id, update) {
    return this.update({ _id: id }, update);
  }

  // Delete documents
  delete(query) {
    const originalLength = this.data.length;
    this.data = this.data.filter((doc) => !this._matchQuery(doc, query));
    const deleted = originalLength - this.data.length;

    if (deleted > 0) {
      this._saveData();
    }

    return { deleted };
  }

  // Delete by ID
  deleteById(id) {
    return this.delete({ _id: id });
  }

  // Count documents
  count(query = {}) {
    return this.find(query).length;
  }

  // Simple query matching
  _matchQuery(doc, query) {
    for (const [key, value] of Object.entries(query)) {
      if (doc[key] !== value) {
        return false;
      }
    }
    return true;
  }

  // Get all documents
  all() {
    return [...this.data];
  }

  // Clear collection
  clear() {
    this.data = [];
    this._saveData();
  }
}

// Sqlite support can be added here in the future
class SqliteCollection {
  constructor(name, database) {
    this.name = name;
    this.database = database;
    // Sqlite initialization would go here
  }
  // later methods for SqliteCollection can be implemented here
}

module.exports = Database;
