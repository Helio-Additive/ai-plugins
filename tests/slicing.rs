use ai_plugins::{SLICING, write_skills};
use std::fs;

#[test]
fn exports_canonical_slicing_documents() {
    let root = tempfile::tempdir().unwrap();
    write_skills(root.path(), SLICING).unwrap();
    assert_eq!(
        SLICING.iter().map(|s| s.name).collect::<Vec<_>>(),
        [
            "check-helio-slice",
            "configure-helio-slice-settings",
            "create-helio-slice",
            "gcode-timing",
            "get-helio-slice-output",
            "helio-slicing-tools",
        ]
    );
    assert_eq!(fs::read_dir(root.path()).unwrap().count(), SLICING.len());
    for skill in SLICING {
        let path = root.path().join(skill.name).join("SKILL.md");
        let bytes = fs::read(path).unwrap();
        assert_eq!(bytes, skill.bytes);
        let document = std::str::from_utf8(&bytes).unwrap().replace("\r\n", "\n");
        let (header, body) = document
            .strip_prefix("---\n")
            .unwrap()
            .split_once("\n---\n")
            .unwrap();
        let meta: serde_yaml_ng::Value = serde_yaml_ng::from_str(header).unwrap();
        assert_eq!(meta["name"].as_str(), Some(skill.name));
        assert_eq!(meta["description"].as_str(), Some(skill.description));
        assert!(!skill.description.trim().is_empty());
        assert!(!body.trim().is_empty());
    }
    assert_eq!(
        SLICING[0].bytes,
        include_bytes!("../plugins/slicing/skills/check-slice/SKILL.mdx")
    );
}

#[test]
fn writes_only_selected_skills_and_propagates_io_errors() {
    let root = tempfile::tempdir().unwrap();
    write_skills(
        root.path(),
        SLICING.iter().filter(|s| s.name == "gcode-timing"),
    )
    .unwrap();
    assert_eq!(fs::read_dir(root.path()).unwrap().count(), 1);
    let file = root.path().join("gcode-timing/SKILL.md");
    assert!(file.is_file());
    assert!(write_skills(file, SLICING).is_err());
}
