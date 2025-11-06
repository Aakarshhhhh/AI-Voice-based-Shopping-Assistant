// AI Shopping Assistant Frontend JavaScript

class ShoppingAssistant {
    constructor() {
        this.isRecording = false;
        this.recognition = null;
        this.cartOpen = false;
        this.analysisOpen = false;
        
        this.initializeApp();
        this.setupEventListeners();
        this.loadProducts();
        this.updateCart();
    }

    initializeApp() {
        // Initialize speech recognition if available
        if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
            const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
            this.recognition = new SpeechRecognition();
            this.recognition.continuous = false;
            this.recognition.interimResults = false;
            this.recognition.lang = 'en-US';
            this.recognition.maxAlternatives = 1;
            
            this.recognition.onresult = (event) => {
                let transcript = '';
                // Get the most confident result
                for (let i = 0; i < event.results.length; i++) {
                    if (event.results[i].isFinal) {
                        transcript += event.results[i][0].transcript;
                    }
                }
                
                if (transcript.trim()) {
                    document.getElementById('command-input').value = transcript.trim();
                    this.sendCommand();
                }
            };
            
            this.recognition.onerror = (event) => {
                console.error('Speech recognition error:', event.error);
                if (event.error !== 'no-speech') {
                    this.showToast('Speech recognition error: ' + event.error, 'error');
                }
                this.stopRecording();
            };
            
            this.recognition.onend = () => {
                this.stopRecording();
            };
            
            this.recognition.onnomatch = () => {
                this.showToast('No speech was recognized', 'error');
                this.stopRecording();
            };
        } else {
            // Hide voice button if not supported
            document.getElementById('voice-btn').style.display = 'none';
        }
    }

    setupEventListeners() {
        // Enter key in input
        document.getElementById('command-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.sendCommand();
            }
        });
    }

    async sendCommand() {
        const input = document.getElementById('command-input');
        const command = input.value.trim();
        
        if (!command) {
            this.showToast('Please enter a command', 'error');
            return;
        }

        // Add user message to chat
        this.addMessage(command, 'user');
        
        // Clear input
        input.value = '';
        
        // Show loading
        this.showLoading(true);
        
        try {
            const response = await fetch('/api/process_command', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ command: command })
            });
            
            const data = await response.json();
            
            if (data.success) {
                // Add assistant response
                this.addMessage(data.response, 'assistant');
                
                // Show NLP analysis
                this.showAnalysis(data);
                
                // Update cart
                this.updateCartDisplay(data.cart_summary);
                
                // Show success toast
                this.showToast('Command processed successfully', 'success');
            } else {
                this.addMessage(data.message, 'assistant');
                this.showToast(data.message, 'error');
            }
        } catch (error) {
            console.error('Error:', error);
            this.addMessage('Sorry, there was an error processing your command.', 'assistant');
            this.showToast('Error processing command', 'error');
        } finally {
            this.showLoading(false);
        }
    }

    sendQuickCommand(command) {
        document.getElementById('command-input').value = command;
        this.sendCommand();
    }

    addMessage(content, type) {
        const messagesContainer = document.getElementById('chat-messages');
        const messageDiv = document.createElement('div');
        messageDiv.className = `message ${type}-message`;
        
        const avatar = document.createElement('div');
        avatar.className = 'message-avatar';
        avatar.innerHTML = type === 'user' ? '<i class="fas fa-user"></i>' : '<i class="fas fa-robot"></i>';
        
        const messageContent = document.createElement('div');
        messageContent.className = 'message-content';
        
        if (typeof content === 'string') {
            messageContent.innerHTML = `<p>${content}</p>`;
        } else {
            messageContent.appendChild(content);
        }
        
        messageDiv.appendChild(avatar);
        messageDiv.appendChild(messageContent);
        messagesContainer.appendChild(messageDiv);
        
        // Scroll to bottom
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    }

    toggleVoiceRecognition() {
        if (!this.recognition) {
            this.showToast('Speech recognition not supported in this browser', 'error');
            return;
        }

        if (this.isRecording) {
            this.stopRecording();
        } else {
            this.startRecording();
        }
    }

    startRecording() {
        this.isRecording = true;
        const voiceBtn = document.getElementById('voice-btn');
        voiceBtn.classList.add('recording');
        voiceBtn.innerHTML = '<i class="fas fa-stop"></i>';
        voiceBtn.title = 'Click to stop recording';
        
        try {
            this.recognition.start();
            this.showToast('🎤 Listening... Speak your complete command', 'success');
            
            // Auto-stop after 10 seconds to prevent hanging
            this.recordingTimeout = setTimeout(() => {
                if (this.isRecording) {
                    this.stopRecording();
                    this.showToast('Recording stopped automatically', 'warning');
                }
            }, 10000);
        } catch (error) {
            console.error('Error starting recognition:', error);
            this.showToast('Could not start voice recognition', 'error');
            this.stopRecording();
        }
    }

    stopRecording() {
        this.isRecording = false;
        const voiceBtn = document.getElementById('voice-btn');
        voiceBtn.classList.remove('recording');
        voiceBtn.innerHTML = '<i class="fas fa-microphone"></i>';
        voiceBtn.title = 'Click to start voice recording';
        
        // Clear timeout
        if (this.recordingTimeout) {
            clearTimeout(this.recordingTimeout);
            this.recordingTimeout = null;
        }
        
        if (this.recognition) {
            try {
                this.recognition.stop();
            } catch (error) {
                console.error('Error stopping recognition:', error);
            }
        }
    }

    async loadProducts() {
        try {
            const response = await fetch('/api/get_products');
            const data = await response.json();
            
            if (data.success) {
                this.displayProducts(data.products);
            }
        } catch (error) {
            console.error('Error loading products:', error);
        }
    }

    displayProducts(products) {
        const grid = document.getElementById('products-grid');
        grid.innerHTML = '';
        
        products.forEach((product, index) => {
            const card = document.createElement('div');
            card.className = 'product-card';
            card.onclick = () => this.addProductToCart(product);
            
            // Get product icon and class based on product type
            const iconInfo = this.getProductIcon(product.name);
            
            card.innerHTML = `
                <div class="product-header">
                    <div class="product-icon ${iconInfo.class}">
                        <i class="${iconInfo.icon}"></i>
                    </div>
                    <div class="product-name">${product.name}</div>
                </div>
                <div class="product-details">
                    ${product.size ? `Size: ${product.size}` : ''} 
                    ${product.color ? `• Color: ${product.color}` : ''}
                    ${product.material ? `• ${product.material}` : ''}
                </div>
                <div class="product-price">₹${product.price}</div>
            `;
            
            // Add staggered animation delay
            card.style.animationDelay = `${index * 0.1}s`;
            card.classList.add('fadeInUp');
            
            grid.appendChild(card);
        });
    }

    getProductIcon(productName) {
        const name = productName.toLowerCase();
        
        if (name.includes('t-shirt') || name.includes('shirt')) {
            return { icon: 'fas fa-tshirt', class: 'tshirt' };
        } else if (name.includes('jeans') || name.includes('pants')) {
            return { icon: 'fas fa-user-tie', class: 'jeans' };
        } else if (name.includes('dress')) {
            return { icon: 'fas fa-female', class: 'dress' };
        } else if (name.includes('jacket') || name.includes('coat')) {
            return { icon: 'fas fa-user-graduate', class: 'jacket' };
        } else if (name.includes('shoes') || name.includes('sneakers') || name.includes('boots')) {
            return { icon: 'fas fa-shoe-prints', class: 'shoes' };
        } else if (name.includes('bag') || name.includes('backpack')) {
            return { icon: 'fas fa-shopping-bag', class: 'bag' };
        } else if (name.includes('sweater') || name.includes('hoodie')) {
            return { icon: 'fas fa-user-ninja', class: 'sweater' };
        } else {
            return { icon: 'fas fa-tag', class: 'tshirt' };
        }
    }

    addProductToCart(product) {
        const command = `add ${product.name.toLowerCase()}`;
        document.getElementById('command-input').value = command;
        this.sendCommand();
    }

    async updateCart() {
        try {
            const response = await fetch('/api/get_cart');
            const data = await response.json();
            
            if (data.success) {
                this.updateCartDisplay(data.cart_summary);
            }
        } catch (error) {
            console.error('Error updating cart:', error);
        }
    }

    updateCartDisplay(cartSummary) {
        const cartCount = document.getElementById('cart-count');
        const cartContent = document.getElementById('cart-content');
        const cartFooter = document.getElementById('cart-footer');
        const cartTotal = document.getElementById('cart-total');
        
        cartCount.textContent = cartSummary.total_items;
        
        if (cartSummary.total_items === 0) {
            cartContent.innerHTML = `
                <div class="empty-cart">
                    <i class="fas fa-shopping-cart"></i>
                    <p>Your cart is empty</p>
                </div>
            `;
            cartFooter.style.display = 'none';
        } else {
            let itemsHTML = '';
            cartSummary.items.forEach(item => {
                itemsHTML += `
                    <div class="cart-item">
                        <div class="cart-item-info">
                            <div class="cart-item-name">${item.product_name}</div>
                            <div class="cart-item-details">
                                Qty: ${item.quantity} 
                                ${item.size ? `• Size: ${item.size}` : ''}
                                ${item.color ? `• Color: ${item.color}` : ''}
                            </div>
                        </div>
                        <div class="cart-item-price">₹${item.total_price.toFixed(2)}</div>
                    </div>
                `;
            });
            
            cartContent.innerHTML = itemsHTML;
            cartTotal.textContent = cartSummary.total_price.toFixed(2);
            cartFooter.style.display = 'block';
        }
    }

    toggleCart() {
        const sidebar = document.getElementById('cart-sidebar');
        this.cartOpen = !this.cartOpen;
        
        if (this.cartOpen) {
            sidebar.classList.add('open');
            this.updateCart();
        } else {
            sidebar.classList.remove('open');
        }
    }

    async clearCart() {
        if (confirm('Are you sure you want to clear your cart?')) {
            try {
                const response = await fetch('/api/clear_cart', {
                    method: 'POST'
                });
                
                const data = await response.json();
                
                if (data.success) {
                    this.updateCart();
                    this.showToast('Cart cleared successfully', 'success');
                } else {
                    this.showToast(data.message, 'error');
                }
            } catch (error) {
                console.error('Error clearing cart:', error);
                this.showToast('Error clearing cart', 'error');
            }
        }
    }

    async processCheckout() {
        try {
            const response = await fetch('/api/checkout', {
                method: 'POST'
            });
            
            const data = await response.json();
            
            if (data.success) {
                const result = data.checkout_result;
                this.addMessage(`🎉 Order placed successfully! Order ID: ${result.order_id}. Total: ₹${result.total_amount.toFixed(2)}`, 'assistant');
                this.updateCart();
                this.toggleCart();
                this.showToast('Order placed successfully!', 'success');
            } else {
                this.showToast(data.message, 'error');
            }
        } catch (error) {
            console.error('Error during checkout:', error);
            this.showToast('Error during checkout', 'error');
        }
    }

    showAnalysis(data) {
        const panel = document.getElementById('analysis-panel');
        const content = document.getElementById('analysis-content');
        
        let analysisHTML = `
            <div class="analysis-item">
                <div class="analysis-label">Intent Detected:</div>
                <div class="analysis-value">${data.intent} (${(data.confidence * 100).toFixed(1)}% confidence)</div>
            </div>
        `;
        
        if (data.entities && Object.keys(data.entities).length > 0) {
            analysisHTML += `
                <div class="analysis-item">
                    <div class="analysis-label">Entities Extracted:</div>
                    <div class="analysis-value">
            `;
            
            for (const [key, value] of Object.entries(data.entities)) {
                if (value && value !== null) {
                    analysisHTML += `<strong>${key}:</strong> ${JSON.stringify(value)} `;
                }
            }
            
            analysisHTML += `
                    </div>
                </div>
            `;
        }
        
        content.innerHTML = analysisHTML;
        panel.classList.add('open');
        
        // Auto-hide after 5 seconds
        setTimeout(() => {
            panel.classList.remove('open');
        }, 5000);
    }

    toggleAnalysis() {
        const panel = document.getElementById('analysis-panel');
        this.analysisOpen = !this.analysisOpen;
        
        if (this.analysisOpen) {
            panel.classList.add('open');
        } else {
            panel.classList.remove('open');
        }
    }

    showLoading(show) {
        const overlay = document.getElementById('loading-overlay');
        if (show) {
            overlay.classList.add('show');
        } else {
            overlay.classList.remove('show');
        }
    }

    showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        const icon = toast.querySelector('.toast-icon');
        const messageEl = toast.querySelector('.toast-message');
        
        // Set content
        messageEl.textContent = message;
        
        // Set type and icon
        toast.className = `toast ${type}`;
        if (type === 'success') {
            icon.innerHTML = '<i class="fas fa-check-circle"></i>';
        } else if (type === 'error') {
            icon.innerHTML = '<i class="fas fa-exclamation-circle"></i>';
        }
        
        // Show toast
        toast.classList.add('show');
        
        // Hide after 3 seconds
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }
}

// Global functions for HTML onclick events
function sendCommand() {
    app.sendCommand();
}

function sendQuickCommand(command) {
    app.sendQuickCommand(command);
}

function toggleVoiceRecognition() {
    app.toggleVoiceRecognition();
}

function toggleCart() {
    app.toggleCart();
}

function clearCart() {
    app.clearCart();
}

function processCheckout() {
    app.processCheckout();
}

function toggleAnalysis() {
    app.toggleAnalysis();
}

function handleKeyPress(event) {
    if (event.key === 'Enter') {
        app.sendCommand();
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new ShoppingAssistant();
});