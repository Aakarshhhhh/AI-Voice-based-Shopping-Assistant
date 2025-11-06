"""
Flask Web Application for NLP Shopping Cart
Creative frontend with voice interaction capabilities
"""

from flask import Flask, render_template, request, jsonify, session
import sys
import os
import uuid
from datetime import datetime

# Add src to path
sys.path.append(os.path.join(os.path.dirname(__file__), 'src'))

from main import VoiceShoppingAssistant
from cart.shopping_cart import ShoppingCart

app = Flask(__name__)
app.secret_key = 'nlp_shopping_cart_secret_key_2024'

# Global storage for user sessions
user_sessions = {}

def get_or_create_assistant(session_id):
    """Get or create shopping assistant for session."""
    if session_id not in user_sessions:
        user_sessions[session_id] = VoiceShoppingAssistant(use_voice=False)
    return user_sessions[session_id]

@app.route('/')
def index():
    """Main shopping interface."""
    if 'session_id' not in session:
        session['session_id'] = str(uuid.uuid4())
    return render_template('index.html')

@app.route('/api/process_command', methods=['POST'])
def process_command():
    """Process natural language shopping command."""
    try:
        data = request.get_json()
        command = data.get('command', '').strip()
        
        if not command:
            return jsonify({
                'success': False,
                'message': 'Please enter a command'
            })
        
        # Get user's shopping assistant
        session_id = session.get('session_id')
        assistant = get_or_create_assistant(session_id)
        
        # Process the command
        result = assistant.process_command(command)
        
        # Format response
        response = assistant.format_response(result)
        
        # Get updated cart summary
        cart_summary = assistant.shopping_cart.get_cart_summary()
        
        return jsonify({
            'success': True,
            'command': command,
            'intent': result.get('intent', 'unknown'),
            'confidence': result.get('confidence', 0),
            'response': response,
            'cart_summary': cart_summary,
            'entities': result.get('entities').__dict__ if result.get('entities') else {}
        })
        
    except Exception as e:
        return jsonify({
            'success': False,
            'message': f'Error processing command: {str(e)}'
        })

@app.route('/api/get_cart')
def get_cart():
    """Get current cart contents."""
    try:
        session_id = session.get('session_id')
        assistant = get_or_create_assistant(session_id)
        cart_summary = assistant.shopping_cart.get_cart_summary()
        
        return jsonify({
            'success': True,
            'cart_summary': cart_summary
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'message': f'Error getting cart: {str(e)}'
        })

@app.route('/api/get_products')
def get_products():
    """Get available products catalog."""
    try:
        session_id = session.get('session_id')
        assistant = get_or_create_assistant(session_id)
        
        products = []
        for product in assistant.shopping_cart.catalog:
            products.append({
                'id': product.id,
                'name': product.name,
                'price': product.price,
                'category': product.category,
                'size': product.size,
                'color': product.color,
                'material': product.material,
                'brand': product.brand
            })
        
        return jsonify({
            'success': True,
            'products': products
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'message': f'Error getting products: {str(e)}'
        })

@app.route('/api/clear_cart', methods=['POST'])
def clear_cart():
    """Clear shopping cart."""
    try:
        session_id = session.get('session_id')
        assistant = get_or_create_assistant(session_id)
        assistant.shopping_cart.clear_cart()
        
        return jsonify({
            'success': True,
            'message': 'Cart cleared successfully'
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'message': f'Error clearing cart: {str(e)}'
        })

@app.route('/api/checkout', methods=['POST'])
def checkout():
    """Process checkout."""
    try:
        session_id = session.get('session_id')
        assistant = get_or_create_assistant(session_id)
        
        checkout_result = assistant.shopping_cart.checkout()
        
        return jsonify({
            'success': checkout_result['success'],
            'checkout_result': checkout_result
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'message': f'Error during checkout: {str(e)}'
        })

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)