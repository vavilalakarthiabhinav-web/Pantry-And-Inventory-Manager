import os
import subprocess
import pandas as pd
import streamlit as st

st.set_page_config(page_title="Campus Visitor Log", page_icon="🏫", layout="wide")

# Use visitor.exe on Windows, ./visitor on Linux/macOS
C_BIN = "visitor.exe" if os.name == "nt" else "./visitor"


def run_c_backend(args):
    """Run the compiled C program and return (returncode, output)."""
    result = subprocess.run([C_BIN] + args, capture_output=True, text=True)
    return result.returncode, result.stdout.strip()


def parse_visitors(raw_output):
    """Convert pipe-delimited C output into a DataFrame."""
    columns = ["ID", "Name", "Purpose", "Person to Meet", "In Time", "Out Time"]
    if not raw_output:
        return pd.DataFrame(columns=columns)
    rows = [line.split("|") for line in raw_output.splitlines() if "|" in line]
    return pd.DataFrame(rows, columns=columns)


st.title("🏫 Campus Visitor Log")
st.caption("Powered by a C Backend + Streamlit Frontend")

tab1, tab2, tab3, tab4 = st.tabs([
    "➕ Check-In Visitor",
    "🟢 Currently Inside",
    "📋 All Logs",
    "🚫 Blocked List"
])

# --- TAB 1: CHECK-IN ---
with tab1:
    st.subheader("Record New Visitor")
    with st.form("checkin_form", clear_on_submit=True):
        name = st.text_input("Visitor Name")
        purpose = st.text_input("Purpose of Visit")
        meet = st.text_input("Person to Meet")
        submitted = st.form_submit_button("Check In")

        if submitted:
            if not (name.strip() and purpose.strip() and meet.strip()):
                st.warning("Please fill in all fields.")
            else:
                # Replace '|' to keep delimiter safe
                code, msg = run_c_backend([
                    "add",
                    name.strip().replace("|", " "),
                    purpose.strip().replace("|", " "),
                    meet.strip().replace("|", " "),
                ])
                if code == 0:
                    st.success(msg)
                else:
                    st.error(msg)

# --- TAB 2: CURRENTLY INSIDE ---
with tab2:
    st.subheader("Visitors Currently Inside Campus")
    _, raw_inside = run_c_backend(["inside"])
    df_inside = parse_visitors(raw_inside)

    if df_inside.empty:
        st.info("No visitors are currently inside the campus.")
    else:
        st.dataframe(df_inside, use_container_width=True, hide_index=True)

        st.divider()
        col1, col2 = st.columns([2, 1])
        with col1:
            selected_id = st.selectbox(
                "Select Visitor ID to Check Out",
                df_inside["ID"].tolist(),
                format_func=lambda x: f"ID {x} — {df_inside.loc[df_inside['ID'] == x, 'Name'].values[0]}"
            )
        with col2:
            st.write("")
            st.write("")
            if st.button("🚪 Check Out Selected", type="primary"):
                code, msg = run_c_backend(["checkout", str(selected_id)])
                if code == 0:
                    st.success(msg)
                    st.rerun()
                else:
                    st.error(msg)

# --- TAB 3: FULL LOG ---
with tab3:
    st.subheader("Complete Visitor History")
    _, raw_all = run_c_backend(["list"])
    df_all = parse_visitors(raw_all)
    st.dataframe(df_all, use_container_width=True, hide_index=True)

# --- TAB 4: BLOCKED LIST ---
with tab4:
    st.subheader("Manage Blocked Persons")
    with st.form("block_form", clear_on_submit=True):
        block_name = st.text_input("Name to Block")
        if st.form_submit_button("Add to Blocked List"):
            if block_name.strip():
                _, msg = run_c_backend(["block", block_name.strip()])
                st.success(msg)
            else:
                st.warning("Enter a name first.")

    st.write("**Currently Blocked:**")
    if os.path.exists("blocked.txt"):
        with open("blocked.txt", "r") as f:
            blocked = [line.strip() for line in f if line.strip()]
        if blocked:
            for person in blocked:
                st.markdown(f"- 🚫 {person}")
        else:
            st.info("Blocked list is empty.")
    else:
        st.info("Blocked list is empty.")