import os
import sys
import re

file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "app.py"))
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

top_right_toggle = """
# --- TOP RIGHT THEME TOGGLE ---
c_spacer, c_toggle = st.columns([9, 1])
with c_toggle:
    is_dark = st.toggle(
        "NIGHT MODE" if st.session_state.get('dark_mode', False) else "DAY MODE", 
        value=st.session_state.get('dark_mode', False),
        key="dark_mode"
    )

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
    /* Style the toggle to look more like the image */
    div[data-testid="stToggle"] {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 999999;
        background: rgba(255, 255, 255, 0.1);
        padding: 5px 15px;
        border-radius: 20px;
        backdrop-filter: blur(10px);
    }
    div[data-testid="stToggle"] label p {
        font-weight: bold !important;
        font-size: 0.9rem !important;
    }
    </style>
    \""", unsafe_allow_html=True)
else:
    st.markdown(\"""
    <style>
    div[data-testid="stToggle"] {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 999999;
        background: rgba(0, 0, 0, 0.05);
        padding: 5px 15px;
        border-radius: 20px;
        backdrop-filter: blur(10px);
    }
    div[data-testid="stToggle"] label p {
        font-weight: bold !important;
        font-size: 0.9rem !important;
    }
    </style>
    \""", unsafe_allow_html=True)
# ------------------------------
"""

target = 'initial_sidebar_state="expanded",\n)'
if target in content:
    content = content.replace(target, target + "\n" + top_right_toggle)
else:
    print("Could not find target")

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)
print("Updated part 1: Dark mode toggle inserted.")
