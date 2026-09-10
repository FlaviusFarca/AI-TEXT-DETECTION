import os
import sys
import re

file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "app.py"))
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Replace top_right_toggle CSS block
top_toggle_regex = r"# --- TOP RIGHT THEME TOGGLE ---.*?# ------------------------------"

new_toggle_logic = """# --- TOP RIGHT THEME TOGGLE ---
c_spacer, c_toggle = st.columns([9, 1])
with c_toggle:
    is_dark = st.toggle(
        "Theme", 
        value=st.session_state.get('dark_mode', False),
        key="dark_mode",
        label_visibility="collapsed"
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
    div[data-testid="stToggle"] {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 999999;
    }
    div[data-testid="stToggle"] div[data-baseweb="checkbox"] > div {
        background-color: #000000 !important;
        height: 40px !important; 
        width: 140px !important; 
        border-radius: 20px !important;
        position: relative;
    }
    div[data-testid="stToggle"] div[data-baseweb="checkbox"] > div::before {
        content: "NIGHT MODE"; 
        color: white; 
        position: absolute; 
        right: 15px; 
        top: 12px; 
        font-size: 11px; 
        font-weight: 800;
        font-family: sans-serif;
    }
    div[data-testid="stToggle"] div[data-baseweb="checkbox"] > div > div {
        height: 32px !important; 
        width: 32px !important; 
        top: 4px !important;
        background-color: white !important;
    }
    div[data-testid="stToggle"] div[data-baseweb="checkbox"] > div > div::after {
        content: "🌙"; 
        position: absolute; 
        left: 6px; 
        top: 4px; 
        font-size: 16px;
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
    }
    div[data-testid="stToggle"] div[data-baseweb="checkbox"] > div {
        background-color: #e2e8f0 !important;
        height: 40px !important; 
        width: 140px !important; 
        border-radius: 20px !important;
        position: relative;
    }
    div[data-testid="stToggle"] div[data-baseweb="checkbox"] > div::before {
        content: "DAY MODE"; 
        color: black; 
        position: absolute; 
        left: 15px; 
        top: 12px; 
        font-size: 11px; 
        font-weight: 800;
        font-family: sans-serif;
    }
    div[data-testid="stToggle"] div[data-baseweb="checkbox"] > div > div {
        height: 32px !important; 
        width: 32px !important; 
        top: 4px !important;
        background-color: white !important;
    }
    div[data-testid="stToggle"] div[data-baseweb="checkbox"] > div > div::after {
        content: "☀️"; 
        position: absolute; 
        left: 6px; 
        top: 4px; 
        font-size: 16px;
    }
    </style>
    \""", unsafe_allow_html=True)
# ------------------------------"""

content = re.sub(top_toggle_regex, new_toggle_logic, content, flags=re.DOTALL)

# 2. Insert missing threshold slider before batch_btn
batch_btn_target = r"            batch_btn = st\.button\(\n                f\"Detectează toate \(\{len\(loaded_files\)\} files\)\",\n                type=\"primary\","

batch_btn_replacement = """            st.markdown('<p style="font-weight: 600; margin-bottom: -15px;">Decision Threshold (%)</p>', unsafe_allow_html=True)
            threshold_val_file = st.slider(
                "threshold_file", 
                min_value=1, 
                max_value=99, 
                value=st.session_state.get('threshold_pct', 50), 
                step=1, 
                label_visibility="collapsed",
                key="slider_file"
            )
            st.session_state.threshold = threshold_val_file / 100.0
            st.session_state.threshold_pct = threshold_val_file
            
            batch_btn = st.button(
                f"Detectează toate ({len(loaded_files)} files)",
                type="primary","""

content = re.sub(batch_btn_target, batch_btn_replacement, content, count=1)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)
print("UI fixed: Toggle styled as pill & File threshold slider added.")
