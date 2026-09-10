import os
import sys
import re

file_path = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "app.py"))
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

target_start = "# ── COLOANA REZULTATE ─────────────────────────────────────────────────────────"

replacement = """# ── COLOANA REZULTATE ─────────────────────────────────────────────────────────

def run_single_model(model_k, mod, m_choice, active_text):
    text_clean = active_text.strip()
    n_tok_check = count_tokens(tokenizer, text_clean)
    num_chunks_check = ((n_tok_check + MAX_TOKENS - 3) // (MAX_TOKENS - 2) if n_tok_check > 0 else 0)

    with st.spinner(f"Se analizează {num_chunks_check} text fragments cu {model_k}..."):
        ph, pa, nc, h_segs, a_segs = predict(mod, tokenizer, text_clean)
    
    p_h_pct = ph * 100
    p_a_pct = pa * 100
    
    res = {
        "label": "AI" if p_a_pct >= st.session_state.get('threshold_pct', 50) else "Human",
        "prob_ai": p_a_pct,
        "prob_human": p_h_pct,
        "model": m_choice,
        "model_key": model_k,
        "num_chunks": nc,
        "text_preview": text_clean[:120],
        "high_ai_segments": h_segs,
        "all_segments": a_segs,
        "timestamp": datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    }
    
    with st.spinner(f"Se generează raportul PDF pentru {model_k}..."):
        try:
            res["pdf_report_bytes"] = generate_pdf_report(res, st.session_state.get("pdf_bytes"))
        except Exception as _pdf_err:
            res["pdf_report_bytes"] = None
            res["pdf_report_error"] = str(_pdf_err)
            
    return res

def render_full_result(r):
    render_result(r["prob_ai"], r["prob_human"], r["model"], r.get("num_chunks", 1))
    render_evolution_chart(r)
    
    label_str = r["label"]
    ci_color = "hl-red" if label_str == "AI" else "hl-green"

    html_text = ""
    for seg in r.get("all_segments", []):
        safe_text = html_lib.escape(seg["text"]).replace("\\n", "<br>")
        if seg["ai_prob"] >= st.session_state.get('threshold_pct', 50):
            html_text += f'<mark style="background-color: #ffcccc;">{safe_text}</mark> '
        else:
            html_text += f"{safe_text} "

    st.markdown(f\"\"\"
    <div style="margin-top:20px; padding:15px; background:rgba(255,255,255,0.05); border:1px solid rgba(255,255,255,0.1); border-radius:8px; max-height:300px; overflow-y:auto; line-height:1.6; font-size:0.95rem;">
    {html_text}
    </div>
    \"\"\", unsafe_allow_html=True)
    
    if r.get("pdf_report_bytes"):
        st.download_button(
            label=f"📄 Download PDF Report ({r['model_key']})",
            data=r["pdf_report_bytes"],
            file_name=f"TextScan_Report_{r['model_key']}_{datetime.datetime.now().strftime('%Y%m%d_%H%M')}.pdf",
            mime="application/pdf",
            use_container_width=True
        )

with col_output:
    st.markdown('<p class="section-label">Result</p>', unsafe_allow_html=True)

    if should_detect and active_text and active_text.strip():
        if selected_key == "compare":
            st.session_state.last_result = None
            st.session_state.last_compare = [
                run_single_model("v1", resources["v1"], "RoBERTa v1 — ChatGPT only", active_text),
                run_single_model("v2", resources["v2"], "RoBERTa v2 — 5 modele AI", active_text)
            ]
        else:
            st.session_state.last_compare = None
            st.session_state.last_result = run_single_model(selected_key, active_model, model_choice, active_text)
            
    elif should_detect:
        st.warning("Please enter some text to analyze.", icon="⚠️")

    if st.session_state.get("last_compare") is not None:
        c1, c2 = st.columns(2)
        with c1:
            st.markdown("### 🔵 RoBERTa v1")
            render_full_result(st.session_state.last_compare[0])
        with c2:
            st.markdown("### 🟢 RoBERTa v2")
            render_full_result(st.session_state.last_compare[1])
            
    elif st.session_state.get("last_result") is not None:
        render_full_result(st.session_state.last_result)
        
    else:
        st.markdown(
            \"\"\"
<div class="empty-state">
<p class="empty-state-title">No text analyzed</p>
<p class="empty-state-sub">Write or paste text, or upload a file, then press Detect</p>
</div>
\"\"\",
            unsafe_allow_html=True,
        )
"""

idx = content.find(target_start)
if idx != -1:
    content = content[:idx] + replacement
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(content)
    print("Updated part 3B: Replaced col_output logic.")
else:
    print("Target not found.")
