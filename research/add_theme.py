import os
import sys
import re

file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "app.py"))
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

sidebar_anchor = '    st.markdown(\'<p class="sidebar-section">Model activ</p>\', unsafe_allow_html=True)'
theme_toggle = """    st.markdown('<p class="sidebar-section" style="margin-top: 15px;">Theme</p>', unsafe_allow_html=True)
    is_dark = st.checkbox("🌙 Dark Mode", value=st.session_state.get('dark_mode', False))
    st.session_state.dark_mode = is_dark
    
    if is_dark:
        st.markdown(\"""
        <style>
        .stApp {
            background-color: #1e1e2a !important;
            color: #ffffff !important;
        }
        .stSidebar {
            background-color: #2a2a35 !important;
        }
        .result-panel {
            background: rgba(255, 255, 255, 0.05) !important;
            backdrop-filter: blur(10px) !important;
            border: 1px solid rgba(255, 255, 255, 0.1) !important;
            color: white !important;
        }
        .st-emotion-cache-16txtl3 {
            color: white !important;
        }
        p, h1, h2, h3, h4, h5, h6, span, div {
            color: #e0e0e0;
        }
        </style>
        \""", unsafe_allow_html=True)
    
    st.markdown('<p class="sidebar-section">Model activ</p>', unsafe_allow_html=True)"""

if sidebar_anchor in content:
    content = content.replace(sidebar_anchor, theme_toggle, 1)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)
print("Theme toggle implemented.")
