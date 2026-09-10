import os
import sys
import re

file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "app.py"))
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Remove slider from sidebar
sidebar_slider_regex = r"    st\.markdown\('<p class=\"sidebar-section\" style=\"margin-top: 15px;\">Decision Threshold \(\%\)</p>', unsafe_allow_html=True\).*?    st\.session_state\.threshold = threshold_val / 100\.0"

content = re.sub(sidebar_slider_regex, "", content, flags=re.DOTALL)

# 2. Insert slider in tab_text before detect_btn
detect_btn_target = """        detect_btn = st.button(
            "Detect text",
            type="primary","""

detect_btn_replacement = """        st.markdown('<p style="font-weight: 600; margin-bottom: -15px;">Decision Threshold (%)</p>', unsafe_allow_html=True)
        threshold_val_text = st.slider(
            "threshold_text", 
            min_value=1, 
            max_value=99, 
            value=st.session_state.get('threshold_pct', 50), 
            step=1, 
            label_visibility="collapsed",
            key="slider_text"
        )
        st.session_state.threshold = threshold_val_text / 100.0
        st.session_state.threshold_pct = threshold_val_text
        
        detect_btn = st.button(
            "Detect text",
            type="primary","""

if detect_btn_target in content:
    content = content.replace(detect_btn_target, detect_btn_replacement, 1)

# 3. Insert slider in tab_file before batch_btn
batch_btn_target = """            batch_btn = st.button(
                "Detecteaza fisiere",
                type="primary","""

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
                "Detecteaza fisiere",
                type="primary","""

if batch_btn_target in content:
    content = content.replace(batch_btn_target, batch_btn_replacement, 1)

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)
print("Updated part 2: Threshold sliders moved to tabs.")
