use std::{
    collections::BTreeMap,
    env, fs,
    path::{Path, PathBuf},
};

fn main() {
    let root = PathBuf::from(env::var_os("CARGO_MANIFEST_DIR").unwrap());
    let mut index = String::from("match (plugin, target) {");
    for (plugin, folder) in [
        ("Slicing", "slicing"),
        ("Dragon", "dragon"),
        ("Scripting", "scripting"),
    ] {
        for (target, platform) in [
            ("Anthropic", "anthropic"),
            ("Codex", "codex"),
            ("OpenAi", "openai"),
            ("KimiChina", "kimi-china"),
            ("KimiGlobal", "kimi-global"),
        ] {
            let dir = format!("plugins/{folder}/_generated/{platform}/skills");
            println!("cargo::rerun-if-changed={dir}");
            let skills = bundle(&root.join(dir));
            index.push_str(&format!(
                "(Plugin::{plugin}, Target::{target}) => &[{skills}],\n"
            ));
        }
    }
    index.push('}');
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap());
    fs::write(out.join("skills.rs"), index).unwrap();
}

fn bundle(dir: &Path) -> String {
    let mut entries = BTreeMap::new();
    for entry in fs::read_dir(dir).unwrap_or_else(|e| panic!("{}: {e}", dir.display())) {
        let entry = entry.unwrap();
        if !entry.path().is_dir() {
            continue;
        }
        let path = entry.path().join("SKILL.md");
        let source =
            fs::read_to_string(&path).unwrap_or_else(|e| panic!("{}: {e}", path.display()));
        let normalized = source.replace("\r\n", "\n");
        let (yaml, body) = normalized
            .strip_prefix("---\n")
            .and_then(|s| s.split_once("\n---\n"))
            .unwrap_or_else(|| panic!("Missing frontmatter in {}", path.display()));
        let meta: serde_yaml_ng::Value =
            serde_yaml_ng::from_str(yaml).unwrap_or_else(|e| panic!("{}: {e}", path.display()));
        let field = |key: &str| {
            meta[key]
                .as_str()
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| panic!("Missing {key} in {}", path.display()))
        };
        let name = field("name");
        let description = field("description");
        assert!(
            name.len() <= 64
                && name.split('-').all(|part| !part.is_empty()
                    && part
                        .bytes()
                        .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit())),
            "Invalid skill name: {name}"
        );
        assert!(!body.trim().is_empty(), "Empty skill: {name}");
        let mut files = BTreeMap::new();
        collect_files(&entry.path(), &entry.path(), &mut files);
        let auxiliary = files.into_values().collect::<String>();
        let item = format!(
            "Skill {{ name: {name:?}, description: {description:?}, bytes: include_bytes!({path:?}), auxiliary: &[{auxiliary}] }},\n"
        );
        assert!(
            entries.insert(name.to_owned(), item).is_none(),
            "Duplicate skill: {name}"
        );
    }
    assert!(!entries.is_empty(), "No skills in {}", dir.display());
    entries.into_values().collect()
}

fn collect_files(root: &Path, dir: &Path, files: &mut BTreeMap<String, String>) {
    for entry in fs::read_dir(dir).unwrap() {
        let entry = entry.unwrap();
        let path = entry.path();
        let kind = entry.file_type().unwrap();
        if kind.is_dir() {
            collect_files(root, &path, files);
        } else {
            assert!(kind.is_file(), "Expected regular file: {}", path.display());
            if entry.file_name() == ".DS_Store" {
                continue;
            }
            let relative = path
                .strip_prefix(root)
                .unwrap()
                .to_str()
                .unwrap()
                .replace(std::path::MAIN_SEPARATOR, "/");
            if relative != "SKILL.md" {
                let item =
                    format!("SkillFile {{ path: {relative:?}, bytes: include_bytes!({path:?}) }},");
                files.insert(relative, item);
            }
        }
    }
}
