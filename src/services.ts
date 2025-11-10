// Sample TypeScript file to demonstrate compilation support
interface User {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
  active?: boolean;
}

interface Post {
  id: string;
  title: string;
  body: string;
  authorId: string;
  tags: string[];
  publishedAt?: Date;
}

class UserService {
  private users: User[] = [];

  constructor(private database: any) {
    this.loadUsers();
  }

  private loadUsers(): void {
    const usersCollection = this.database.collection('users');
    this.users = usersCollection.all();
  }

  public createUser(userData: Omit<User, 'id' | 'createdAt'>): User {
    const user: User = {
      id: this.generateId(),
      ...userData,
      createdAt: new Date(),
      active: true
    };

    const usersCollection = this.database.collection('users');
    usersCollection.insert(user);
    this.users.push(user);

    return user;
  }

  public getUserById(id: string): User | null {
    return this.users.find(user => user.id === id) || null;
  }

  public updateUser(id: string, updates: Partial<User>): User | null {
    const userIndex = this.users.findIndex(user => user.id === id);
    
    if (userIndex === -1) {
      return null;
    }

    this.users[userIndex] = { ...this.users[userIndex], ...updates };
    
    const usersCollection = this.database.collection('users');
    usersCollection.updateById(id, updates);

    return this.users[userIndex];
  }

  public deleteUser(id: string): boolean {
    const userIndex = this.users.findIndex(user => user.id === id);
    
    if (userIndex === -1) {
      return false;
    }

    this.users.splice(userIndex, 1);
    
    const usersCollection = this.database.collection('users');
    usersCollection.deleteById(id);

    return true;
  }

  public getActiveUsers(): User[] {
    return this.users.filter(user => user.active);
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}

class PostService {
  private posts: Post[] = [];

  constructor(private database: any, private userService: UserService) {
    this.loadPosts();
  }

  private loadPosts(): void {
    const postsCollection = this.database.collection('posts');
    this.posts = postsCollection.all();
  }

  public createPost(postData: Omit<Post, 'id'>, authorId: string): Post | null {
    // Verify author exists
    const author = this.userService.getUserById(authorId);
    if (!author) {
      return null;
    }

    const post: Post = {
      id: this.generateId(),
      ...postData,
      authorId
    };

    const postsCollection = this.database.collection('posts');
    postsCollection.insert(post);
    this.posts.push(post);

    return post;
  }

  public getPostsByAuthor(authorId: string): Post[] {
    return this.posts.filter(post => post.authorId === authorId);
  }

  public getPublishedPosts(): Post[] {
    return this.posts.filter(post => post.publishedAt !== undefined);
  }

  public publishPost(id: string): Post | null {
    const post = this.posts.find(p => p.id === id);
    
    if (!post) {
      return null;
    }

    post.publishedAt = new Date();
    
    const postsCollection = this.database.collection('posts');
    postsCollection.updateById(id, { publishedAt: post.publishedAt });

    return post;
  }

  private generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}

// Export for CommonJS (after TypeScript compilation)
export { User, Post, UserService, PostService };
