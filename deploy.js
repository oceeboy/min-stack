// Deployment script for cPanel and other hosting providers
const fs = require('fs');
const path = require('path');
const BuildSystem = require('./build');

class DeploySystem {
  constructor() {
    this.builder = new BuildSystem();
  }

  async deploy(target = 'cpanel') {
    console.log(`🚀 Deploying to ${target}...`);
    
    try {
      // First, build the project
      await this.builder.build();
      
      switch (target.toLowerCase()) {
        case 'cpanel':
          await this.deployCPanel();
          break;
        case 'vps':
          await this.deployVPS();
          break;
        case 'heroku':
          await this.deployHeroku();
          break;
        case 'zip':
          await this.createDeploymentZip();
          break;
        default:
          throw new Error(`Unknown deployment target: ${target}`);
      }
      
      console.log('✅ Deployment completed successfully!');
      
    } catch (error) {
      console.error('❌ Deployment failed:', error);
      process.exit(1);
    }
  }

  async deployCPanel() {
    console.log('📦 Preparing cPanel deployment...');
    
    // Create cPanel-specific files
    this.createCPanelFiles();
    
    // Generate deployment instructions
    this.generateCPanelInstructions();
  }

  createCPanelFiles() {
    const buildDir = './build';
    
    // Create .htaccess for Apache
    const htaccess = `
# Min FullStack Framework - cPanel Configuration
RewriteEngine On

# Handle Node.js application
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^(.*)$ /server.js [L]

# Security headers
Header always set X-Frame-Options DENY
Header always set X-Content-Type-Options nosniff
Header always set X-XSS-Protection "1; mode=block"

# Compression
<IfModule mod_deflate.c>
    AddOutputFilterByType DEFLATE text/plain
    AddOutputFilterByType DEFLATE text/html
    AddOutputFilterByType DEFLATE text/xml
    AddOutputFilterByType DEFLATE text/css
    AddOutputFilterByType DEFLATE application/xml
    AddOutputFilterByType DEFLATE application/xhtml+xml
    AddOutputFilterByType DEFLATE application/rss+xml
    AddOutputFilterByType DEFLATE application/javascript
    AddOutputFilterByType DEFLATE application/x-javascript
</IfModule>

# Cache control
<IfModule mod_expires.c>
    ExpiresActive On
    ExpiresByType text/css "access plus 1 month"
    ExpiresByType application/javascript "access plus 1 month"
    ExpiresByType image/png "access plus 1 month"
    ExpiresByType image/jpg "access plus 1 month"
    ExpiresByType image/jpeg "access plus 1 month"
    ExpiresByType image/gif "access plus 1 month"
</IfModule>
`.trim();

    fs.writeFileSync(path.join(buildDir, '.htaccess'), htaccess);
    
    // Create startup script
    const startup = `#!/bin/bash
# Min FullStack Framework Startup Script for cPanel
export NODE_ENV=production
export PORT=\${PORT:-4123}

# Start the application
node server.js
`;

    fs.writeFileSync(path.join(buildDir, 'startup.sh'), startup);
    fs.chmodSync(path.join(buildDir, 'startup.sh'), '755');
    
    // Create package.json for cPanel
    const packageJson = {
      "name": "min-fullstack-app",
      "version": "1.0.0",
      "description": "Min FullStack Framework Application",
      "main": "server.js",
      "scripts": {
        "start": "node server.js",
        "stop": "pkill -f server.js",
        "restart": "npm run stop && npm run start"
      },
      "engines": {
        "node": ">=14.0.0"
      },
      "keywords": ["fullstack", "framework", "cpanel"],
      "author": "",
      "license": "MIT"
    };

    fs.writeFileSync(
      path.join(buildDir, 'package.json'),
      JSON.stringify(packageJson, null, 2)
    );

    console.log('📁 Created cPanel configuration files');
  }

  generateCPanelInstructions() {
    const instructions = `
# Min FullStack Framework - cPanel Deployment Instructions

## Prerequisites
- cPanel hosting account with Node.js support
- SSH access (recommended)
- File Manager access

## Deployment Steps

### 1. Upload Files
- Compress the entire 'build' folder as a ZIP file
- Upload to your cPanel File Manager
- Extract to your domain's public_html folder (or subdomain folder)

### 2. Setup Node.js Application
- Go to cPanel → Node.js Apps
- Create New App:
  - Node.js Version: 14+ (latest available)
  - Application Mode: Production
  - Application Root: /public_html (or your domain folder)
  - Application URL: your-domain.com
  - Startup File: server.js

### 3. Configure Environment
- Set environment variables if needed:
  - PORT: (usually auto-set by cPanel)
  - NODE_ENV: production

### 4. Start Application
- Click "Start App" in cPanel Node.js interface
- Or via SSH: npm start

## File Structure After Deployment
\`\`\`
public_html/
├── server.js          # Main application file
├── package.json       # Node.js configuration
├── startup.sh         # Startup script
├── .htaccess         # Apache configuration
├── core/             # Framework core modules
├── assets/           # Static assets (CSS, JS, images)
├── data/             # Database files (if using file storage)
└── views/            # Template files
\`\`\`

## Troubleshooting

### Common Issues:
1. **App won't start**: Check Node.js version compatibility
2. **Static files not loading**: Verify .htaccess configuration
3. **Database errors**: Ensure data folder has write permissions
4. **Port conflicts**: Let cPanel auto-assign the port

### Log Files:
- Check cPanel Error Logs for application errors
- Use console.log in your code for debugging

### SSH Commands:
\`\`\`bash
# Check if app is running
ps aux | grep node

# Restart application
npm restart

# View real-time logs
tail -f ~/logs/\${DOMAIN}_error_log
\`\`\`

## Performance Tips
- Enable gzip compression (included in .htaccess)
- Use cPanel's built-in caching features
- Optimize static assets
- Monitor resource usage in cPanel

## Security Notes
- Keep Node.js updated via cPanel
- Regularly backup your data folder
- Monitor access logs for suspicious activity
- Use HTTPS (Let's Encrypt available in most cPanel installations)

## Support
- Check cPanel documentation for Node.js apps
- Contact your hosting provider for Node.js specific issues
- Framework documentation: [Your documentation URL]
`;

    fs.writeFileSync('./CPANEL_DEPLOYMENT.md', instructions.trim());
    console.log('📖 Generated deployment instructions: CPANEL_DEPLOYMENT.md');
  }

  async deployVPS() {
    console.log('🖥️ Preparing VPS deployment...');
    
    const dockerFile = `
FROM node:16-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .

EXPOSE 4123

CMD ["npm", "start"]
`;

    const dockerCompose = `
version: '3.8'
services:
  app:
    build: .
    ports:
      - "4123:4123"
    environment:
      - NODE_ENV=production
    volumes:
      - ./data:/app/data
    restart: unless-stopped
`;

    fs.writeFileSync('./build/Dockerfile', dockerFile.trim());
    fs.writeFileSync('./build/docker-compose.yml', dockerCompose.trim());
    
    console.log('🐳 Created Docker configuration');
  }

  async deployHeroku() {
    console.log('🟣 Preparing Heroku deployment...');
    
    const procfile = 'web: node server.js';
    fs.writeFileSync('./build/Procfile', procfile);
    
    console.log('📝 Created Procfile for Heroku');
  }

  async createDeploymentZip() {
    console.log('🗜️ Creating deployment ZIP...');
    
    // Simple ZIP creation using Node.js built-ins (tar as fallback)
    const { exec } = require('child_process');
    
    return new Promise((resolve, reject) => {
      // Try to use system zip command
      exec('which zip', (error) => {
        if (error) {
          // Fallback to tar if zip not available
          this.createDeploymentTar();
          resolve();
        } else {
          // Use system zip command
          exec('cd build && zip -r ../min-fullstack-deployment.zip .', (zipError, stdout, stderr) => {
            if (zipError) {
              console.error('ZIP creation failed:', zipError);
              this.createDeploymentTar();
            } else {
              console.log('📦 Created deployment ZIP: min-fullstack-deployment.zip');
            }
            resolve();
          });
        }
      });
    });
  }

  createDeploymentTar() {
    console.log('📦 Creating deployment TAR (ZIP not available)...');
    const { exec } = require('child_process');
    
    exec('cd build && tar -czf ../min-fullstack-deployment.tar.gz .', (error, stdout, stderr) => {
      if (error) {
        console.error('TAR creation failed:', error);
        console.log('💡 Please manually compress the build/ folder');
      } else {
        console.log('📦 Created deployment TAR: min-fullstack-deployment.tar.gz');
      }
    });
  }
}

// CLI handling
if (require.main === module) {
  const target = process.argv[2] || 'cpanel';
  const deployer = new DeploySystem();
  deployer.deploy(target);
}

module.exports = DeploySystem;
