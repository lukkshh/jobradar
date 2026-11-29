from jobradar import main


def test_main_prints_readiness_message(capsys) -> None:
    main()

    assert capsys.readouterr().out == "JobRadar is ready.\n"
