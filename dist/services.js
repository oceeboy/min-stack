// Sample TypeScript file to demonstrate compilation support
// Interface removed during compilation

  private loadUsers(){
    const usersCollection = this.database.collection('users');
    this.users = usersCollection.all();
  }

  public createUser(userData, 'id' | 'createdAt'>){
    const user= {
      id),
      ...userData,
      createdAt),
      active= this.database.collection('users');
    usersCollection.insert(user);
    this.users.push(user);

    return user;
  }

  public getUserById(id){
    return this.users.find(user => user.id === id) || null;
  }

  public updateUser(id, updates){
    const userIndex = this.users.findIndex(user => user.id === id);
    
    if (userIndex === -1) {
      return null;
    }

    this.users[userIndex] = { ...this.users[userIndex], ...updates };
    
    const usersCollection = this.database.collection('users');
    usersCollection.updateById(id, updates);

    return this.users[userIndex];
  }

  public deleteUser(id){
    const userIndex = this.users.findIndex(user => user.id === id);
    
    if (userIndex === -1) {
      return false;
    }

    this.users.splice(userIndex, 1);
    
    const usersCollection = this.database.collection('users');
    usersCollection.deleteById(id);

    return true;
  }

  public getActiveUsers(){
    return this.users.filter(user => user.active);
  }

  private generateId(){
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}

class PostService {

    this.loadPosts();
  }

  private loadPosts(){
    const postsCollection = this.database.collection('posts');
    this.posts = postsCollection.all();
  }

  public createPost(postData, 'id'>, authorId){
    // Verify author exists
    const author = this.userService.getUserById(authorId);
    if (!author) {
      return null;
    }

    const post= {
      id),
      ...postData,
      authorId
    };

    const postsCollection = this.database.collection('posts');
    postsCollection.insert(post);
    this.posts.push(post);

    return post;
  }

  public getPostsByAuthor(authorId){
    return this.posts.filter(post => post.authorId === authorId);
  }

  public getPublishedPosts(){
    return this.posts.filter(post => post.publishedAt !== undefined);
  }

  public publishPost(id){
    const post = this.posts.find(p => p.id === id);
    
    if (!post) {
      return null;
    }

    post.publishedAt = new Date();
    
    const postsCollection = this.database.collection('posts');
    postsCollection.updateById(id, { publishedAt);

    return post;
  }

  private generateId(){
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }
}

// Export for CommonJS (after TypeScript compilation)
module.exports = { User, Post, UserService, PostService };
